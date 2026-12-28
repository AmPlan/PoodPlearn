import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatLocalDate, parseLocalDate, startOfDay } from "@/lib/daily-plan/date-utils";
import {
  buildCategoryCandidates,
  buildHistoryEntries,
  buildInitialAssessmentCandidates,
  pickDifficultyLevel,
  summarizeCategories,
} from "@/lib/daily-plan/recommendation";
import { buildEnrichedSchedule } from "@/lib/daily-plan/serialize";
import { prisma } from "@/lib/infrastructure/prisma";
import { checkPatientPermission, parsePatientId } from "@/lib/server/utils/patientUtils";
import { AuthSession, withAuth } from "@/server/auth";

type DailyPlanContext = {
  params: { patientId: string } | Promise<{ patientId: string }>;
};

const dateQuerySchema = z.object({
  date: z.iso.date({ error: "Date must be a valid date in YYYY-MM-DD format." }).optional(),
});

const trainingSetInclude = { category: true, difficultyLevel: true } as const;

const jsonError = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Shared setup for both handlers: patient ID, permission, date and error handling. */
function dailyPlanRoute(
  failureMessage: string,
  handler: (patientId: number, targetDate: Date) => Promise<NextResponse>,
) {
  return withAuth(
    ["PATIENT", "THERAPIST"],
    async (req: NextRequest, session: AuthSession, context: DailyPlanContext) => {
      try {
        const patientId = parsePatientId((await context.params).patientId);
        if (patientId === null) return jsonError("Invalid patientId.", 400);

        const permission = await checkPatientPermission(session, patientId);
        if (permission !== true) return permission;

        const query = dateQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
        if (!query.success) return jsonError(query.error.issues[0].message, 400);

        const { date } = query.data;
        return await handler(patientId, startOfDay(date ? parseLocalDate(date) : new Date()));
      } catch (error) {
        console.error(failureMessage, error);
        return jsonError(failureMessage, 500);
      }
    },
  );
}

export const GET = dailyPlanRoute("Unable to fetch daily plans.", async (patientId, targetDate) => {
  const schedules = await prisma.dailyPlanSchedule.findMany({
    where: { trainingPlan: { patientId }, scheduledDate: targetDate },
    include: {
      trainingPlan: { include: { trainingSet: { include: trainingSetInclude } } },
      sessionResult: {
        include: { sessionCategoryResult: { include: { trainingSet: true } } },
      },
    },
    orderBy: { trainingPlan: { planRole: "asc" } },
  });

  return NextResponse.json({ data: await Promise.all(schedules.map(buildEnrichedSchedule)) });
});

/** Loads the patient's recent results and all available training content. */
function loadRecommendationData(patientId: number) {
  const include = { ...trainingSetInclude, setQuestions: { select: { questionId: true } } };

  return Promise.all([
    prisma.sessionCategoryResult.findMany({
      where: { sessionResult: { patientId }, endedAt: { not: null } },
      include: { trainingSet: { include } },
      orderBy: { endedAt: "desc" },
      take: 20,
    }),
    prisma.trainingSet.findMany({
      where: { deletedAt: null, isStandardAssessment: false },
      include,
      orderBy: [{ categoryId: "asc" }, { difficultyId: "asc" }, { setId: "asc" }],
    }),
    prisma.difficultyLevel.findMany({ orderBy: { difficultyLevel: "asc" } }),
  ]);
}

type RecommendationData = Awaited<ReturnType<typeof loadRecommendationData>>;

/** Ranks the categories from the latest completed standard assessment. */
async function loadAssessmentRanking(patientId: number) {
  const assessment = await prisma.assessmentResult.findFirst({
    where: {
      patientId,
      endedAt: { not: null },
      trainingSet: { isStandardAssessment: true },
      assessmentCategoryResults: { some: {} },
    },
    orderBy: { startedAt: "desc" },
    select: {
      assessmentCategoryResults: {
        include: { category: true },
        orderBy: { assessmentCategoryResultId: "asc" },
      },
    },
  });

  return buildInitialAssessmentCandidates(
    (assessment?.assessmentCategoryResults ?? []).map((result) => ({
      ...result,
      categoryName: result.category.categoryName,
    })),
  );
}

/** Uses training history if there is any, otherwise the initial assessment. */
async function buildRecommendation(
  patientId: number,
  [results, availableSets, difficultyLevels]: RecommendationData,
) {
  const history = buildHistoryEntries(results);
  const ranking = history.length === 0 ? await loadAssessmentRanking(patientId) : [];

  const scores =
    history.length > 0
      ? history.slice(0, 3).map((entry) => entry.scorePercent)
      : ranking.map((category) => category.averageScorePercent);
  const overallScorePercent =
    scores.reduce((total, score) => total + score, 0) / (scores.length || 1);

  const difficulty = pickDifficultyLevel(
    history[0]?.difficultyLevel ?? difficultyLevels[0].difficultyLevel,
    overallScorePercent,
    difficultyLevels,
  );
  if (!difficulty) return null;

  // After an assessment, train the weakest and the strongest category.
  const candidates =
    ranking.length >= 2
      ? [ranking[0], ranking[ranking.length - 1]]
      : buildCategoryCandidates(
          summarizeCategories(history),
          difficulty.difficultyId,
          availableSets,
        );

  return { overallScorePercent, difficulty, candidates };
}

/**
 * Picks a random set for each category, preferring the recommended difficulty.
 * If only one set is found, tries to add a second from the same category and difficulty.
 */
function pickTrainingSets<
  T extends { setId: number; categoryId: number; difficultyId: number },
>(
  categories: { categoryId: number; difficultyId?: number | null }[],
  sets: T[],
  difficultyId: number,
): T[] {
  const picked = categories.flatMap((category) => {
    const inCategory = sets.filter((set) => set.categoryId === category.categoryId);
    const target = category.difficultyId ?? difficultyId;
    const atDifficulty = inCategory.filter((set) => set.difficultyId === target);
    const eligible = atDifficulty.length > 0 ? atDifficulty : inCategory;
    return eligible.length > 0 ? [eligible[Math.floor(Math.random() * eligible.length)]] : [];
  });

  if (picked.length === 1) {
    const [first] = picked;
    const extra = sets.find(
      (set) =>
        set.categoryId === first.categoryId &&
        set.difficultyId === first.difficultyId &&
        set.setId !== first.setId,
    );
    if (extra) picked.push(extra);
  }

  return picked;
}

/** Returns the date's existing schedules, or creates them from the chosen sets. */
function findOrCreateSchedules(
  patientId: number,
  targetDate: Date,
  trainingSets: RecommendationData[1],
) {
  return prisma.$transaction(async (tx) => {
    // Stops concurrent requests from creating the same day's plan twice.
    const dateKey = formatLocalDate(targetDate, "UTC");
    await tx.$queryRaw`
      SELECT 1 AS locked
      FROM (
        SELECT pg_advisory_xact_lock(${patientId}, hashtext(${dateKey}))
      ) AS transaction_lock
    `;

    const existing = await tx.dailyPlanSchedule.findMany({
      where: {
        trainingPlan: { patientId },
        scheduledDate: targetDate,
        status: { in: ["PENDING", "COMPLETED"] },
      },
      include: {
        trainingPlan: { include: { trainingSet: { include: trainingSetInclude } } },
      },
      orderBy: { trainingPlan: { planRole: "asc" } },
    });
    if (existing.length > 0) return { existing };

    const created = await Promise.all(
      trainingSets.map(async ({ setId, title }, index) => {
        const planRole = index === 0 ? "MAIN" : "SECONDARY";
        const { trainingPlanId } = await tx.trainingPlan.create({
          data: { patientId, trainingSetId: setId, planRole },
        });
        const schedule = await tx.dailyPlanSchedule.create({
          data: { trainingPlanId, scheduledDate: targetDate, status: "PENDING" },
        });

        return toScheduleResponse(schedule, {
          trainingPlanId,
          planRole,
          trainingSetId: setId,
          trainingSet: { title },
        });
      }),
    );

    return { created };
  });
}

function toScheduleResponse<Role, Status, Title>(
  schedule: { scheduledDate: Date; dailyPlanScheduleId: number; status: Status },
  plan: {
    trainingPlanId: number;
    planRole: Role;
    trainingSetId: number;
    trainingSet: { title: Title };
  },
) {
  const { scheduledDate, dailyPlanScheduleId, status } = schedule;
  const { trainingPlanId, planRole, trainingSetId, trainingSet } = plan;

  return {
    scheduledDate,
    planRole,
    trainingPlan: { trainingPlanId, trainingPlanTitle: trainingSet.title, trainingSetId },
    dailyPlanSchedule: { dailyPlanScheduleId, status },
  };
}

const toCategory = ({ categoryId, categoryName }: { categoryId: number; categoryName: string }) => ({
  categoryId,
  categoryName,
});

const toDifficulty = (level: RecommendationData[1][number]["difficultyLevel"]) => ({
  difficultyId: level.difficultyId,
  difficultyLevel: level.difficultyLevel,
  difficultyName: level.difficultyName,
});

export const POST = dailyPlanRoute(
  "Unable to generate daily training plan.",
  async (patientId, targetDate) => {
    const data = await loadRecommendationData(patientId);
    const [, availableSets, difficultyLevels] = data;
    if (availableSets.length === 0 || difficultyLevels.length === 0) {
      return jsonError("No training content is available.", 404);
    }

    const recommendation = await buildRecommendation(patientId, data);
    if (!recommendation) return jsonError("Unable to determine a difficulty level.", 500);
    const { overallScorePercent, difficulty, candidates } = recommendation;

    const topCategories = candidates.slice(0, 2);
    const trainingSets = pickTrainingSets(topCategories, availableSets, difficulty.difficultyId);
    if (trainingSets.length === 0) {
      return jsonError("Unable to find a training set for the selected category.", 500);
    }

    const { existing, created } = await findOrCreateSchedules(patientId, targetDate, trainingSets);

    if (existing) {
      const primarySet = existing[0].trainingPlan.trainingSet;
      const category = toCategory(primarySet.category);
      const savedCategories = new Map(
        existing.map(({ trainingPlan }) => {
          const saved = toCategory(trainingPlan.trainingSet.category);
          return [saved.categoryId, saved];
        }),
      );

      return NextResponse.json(
        {
          message: "Daily training plan already exists for this date.",
          data: {
            category,
            topCategories: [...savedCategories.values()],
            recommendedDifficulty: toDifficulty(primarySet.difficultyLevel),
            recommendation: {
              overallScorePercent,
              priorityScore:
                candidates.find((c) => c.categoryId === category.categoryId)?.priorityScore ?? 0,
            },
            existingScheduleCount: existing.length,
            existingSchedules: existing.map((s) => toScheduleResponse(s, s.trainingPlan)),
          },
        },
        { status: 201 },
      );
    }

    const [mainCategory] = topCategories;

    return NextResponse.json(
      {
        message: "Daily training plan generated successfully.",
        data: {
          category: toCategory(mainCategory),
          topCategories,
          recommendedDifficulty: toDifficulty(trainingSets[0].difficultyLevel),
          recommendation: { overallScorePercent, priorityScore: mainCategory.priorityScore },
          generatedScheduleCount: created.length,
          generatedSchedules: created,
        },
      },
      { status: 201 },
    );
  },
);