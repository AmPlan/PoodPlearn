import { NextRequest, NextResponse } from "next/server";
import { formatLocalDate, parseLocalDate, startOfDay } from "@/lib/daily-plan/date-utils";
import {
  buildCategoryCandidates,
  buildHistoryEntries,
  buildInitialAssessmentCandidates,
  pickDifficultyLevel,
  summarizeCategories,
} from "@/lib/daily-plan/recommendation";
import { buildEnrichedSchedule } from "@/lib/daily-plan/serialize";
import { prisma } from "@/lib/prisma";
import { checkPatientPermission, parsePatientId } from "@/lib/server/utils/patientUtils";
import { AuthSession, withAuth } from "@/server/auth";
import { z } from "zod";

type DailyPlanContext = {
  params: { patientId: string } | Promise<{ patientId: string }>;
};

const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() + 1 === month &&
      date.getUTCDate() === day
    );
  }, "Date must be a valid calendar date.");

const dateQuerySchema = z.object({ date: localDateSchema.optional() });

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
        if (!query.success) {
          return jsonError(query.error.issues[0]?.message ?? "Invalid query parameters.", 400);
        }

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
      trainingPlan: {
        include: { trainingSet: { include: { category: true, difficultyLevel: true } } },
      },
      sessionResult: {
        include: { sessionCategoryResult: { include: { trainingSet: true } } },
      },
    },
    orderBy: { trainingPlan: { planRole: "asc" } },
  });

  const data = await Promise.all(schedules.map(buildEnrichedSchedule));
  return NextResponse.json({ data }, { status: 200 });
});

/** Loads the patient's recent results and all available training content. */
function loadRecommendationData(patientId: number) {
  const include = {
    category: true,
    difficultyLevel: true,
    setQuestions: { select: { questionId: true } },
  } as const;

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

function loadInitialAssessmentCandidates(patientId: number) {
  return prisma.assessmentCategoryResult.findMany({
    where: {
      assessmentResult: {
        patientId,
        endedAt: { not: null },
        trainingSet: { isStandardAssessment: true },
      },
    },
    select: {
      assessmentResultId: true,
      categoryId: true,
      totalScore: true,
      maxScore: true,
      recommendedDifficultyId: true,
      category: { select: { categoryName: true } },
    },
    orderBy: [
      { assessmentResult: { startedAt: "desc" } },
      { assessmentCategoryResultId: "asc" },
    ],
  });
}

/**
 * Picks a random set for each category, preferring the recommended difficulty.
 * If only one set is found, tries to add a second from the same category and difficulty.
 */
function pickTrainingSets<
  T extends { setId: unknown; categoryId: unknown; difficultyId: unknown },
>(
  categories: { categoryId: unknown; difficultyId?: number | null }[],
  sets: T[],
  difficultyId: unknown,
): T[] {
  const picked = categories.flatMap((category) => {
    const { categoryId } = category;
    const inCategory = sets.filter((set) => set.categoryId === categoryId);
    const targetDifficultyId = category.difficultyId ?? difficultyId;
    const atDifficulty = inCategory.filter((set) => set.difficultyId === targetDifficultyId);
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

export const POST = dailyPlanRoute(
  "Unable to generate daily training plan.",
  async (patientId, targetDate) => {
    const [results, availableSets, difficultyLevels] = await loadRecommendationData(patientId);

    if (availableSets.length === 0 || difficultyLevels.length === 0) {
      return jsonError("No training content is available.", 404);
    }

    const history = buildHistoryEntries(results);
    const assessmentResults =
      history.length === 0 ? await loadInitialAssessmentCandidates(patientId) : [];
    const latestAssessmentResultId = assessmentResults[0]?.assessmentResultId;
    const rankedAssessmentCategories =
      latestAssessmentResultId === undefined
        ? []
        : buildInitialAssessmentCandidates(
            assessmentResults
              .filter((result) => result.assessmentResultId === latestAssessmentResultId)
              .map((result) => ({
                categoryId: result.categoryId,
                categoryName: result.category.categoryName,
                totalScore: result.totalScore,
                maxScore: result.maxScore,
                recommendedDifficultyId: result.recommendedDifficultyId,
              })),
          );
    const initialAssessmentCandidates =
      rankedAssessmentCategories.length >= 2
        ? [
            rankedAssessmentCategories[0],
            rankedAssessmentCategories[rankedAssessmentCategories.length - 1],
          ]
        : [];
    const recent = history.slice(0, 3);
    const overallScorePercent =
      history.length > 0
        ? recent.reduce((total, entry) => total + entry.scorePercent, 0) / (recent.length || 1)
        : rankedAssessmentCategories.reduce(
            (total, category) => total + category.averageScorePercent,
            0,
          ) / (rankedAssessmentCategories.length || 1);

    const difficulty = pickDifficultyLevel(
      history[0]?.difficultyLevel ?? difficultyLevels[0].difficultyLevel,
      overallScorePercent,
      difficultyLevels,
    );
    if (!difficulty) return jsonError("Unable to determine a difficulty level.", 500);

    const candidates =
      initialAssessmentCandidates.length > 0
        ? initialAssessmentCandidates
        : buildCategoryCandidates(
            summarizeCategories(history),
            difficulty.difficultyId,
            availableSets,
          );
    if (candidates.length === 0) return jsonError("Unable to determine a category.", 500);

    const topCategories = candidates.slice(0, 2);
    const trainingSets = pickTrainingSets(topCategories, availableSets, difficulty.difficultyId);
    if (trainingSets.length === 0) {
      return jsonError("Unable to find a training set for the selected category.", 500);
    }

    const [mainCategory] = topCategories;
    const [mainSet] = trainingSets;
    const summary = {
      category: {
        categoryId: mainCategory.categoryId,
        categoryName: mainCategory.categoryName,
      },
      topCategories,
      recommendedDifficulty: {
        difficultyId: mainSet.difficultyId,
        difficultyLevel: mainSet.difficultyLevel.difficultyLevel,
        difficultyName: mainSet.difficultyLevel.difficultyName,
      },
      recommendation: { overallScorePercent, priorityScore: mainCategory.priorityScore },
    };

    const planResult = await prisma.$transaction(async (tx) => {
      const dateKey = formatLocalDate(targetDate, "UTC");
      await tx.$queryRaw<Array<{ locked: number }>>`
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
          trainingPlan: {
            include: {
              trainingSet: { include: { category: true, difficultyLevel: true } },
            },
          },
        },
        orderBy: { trainingPlan: { planRole: "asc" } },
      });

      if (existing.length > 0) {
        return { kind: "existing" as const, existing };
      }

      const generatedSchedules = await Promise.all(
        trainingSets.map(async ({ setId, title }, index) => {
          const planRole = index === 0 ? "MAIN" : "SECONDARY";
          const { trainingPlanId, trainingSetId } = await tx.trainingPlan.create({
            data: { patientId, trainingSetId: setId, planRole },
          });
          const { dailyPlanScheduleId, status } = await tx.dailyPlanSchedule.create({
            data: { trainingPlanId, scheduledDate: targetDate, status: "PENDING" },
          });

          return {
            scheduledDate: targetDate,
            planRole,
            trainingPlan: { trainingPlanId, trainingPlanTitle: title, trainingSetId },
            dailyPlanSchedule: { dailyPlanScheduleId, status },
          };
        }),
      );

      return { kind: "generated" as const, generatedSchedules };
    });

    if (planResult.kind === "existing") {
      const existing = planResult.existing;
      const [{ trainingPlan: primaryPlan }] = existing;
      const primarySet = primaryPlan.trainingSet;
      const savedCategories = new Map(
        existing.map(({ trainingPlan }) => {
          const category = trainingPlan.trainingSet.category;
          return [category.categoryId, {
            categoryId: category.categoryId,
            categoryName: category.categoryName,
          }] as const;
        }),
      );
      const existingSchedules = existing.map(
        ({ scheduledDate, dailyPlanScheduleId, status, trainingPlan }) => ({
          scheduledDate,
          planRole: trainingPlan.planRole,
          trainingPlan: {
            trainingPlanId: trainingPlan.trainingPlanId,
            trainingPlanTitle: trainingPlan.trainingSet.title,
            trainingSetId: trainingPlan.trainingSetId,
          },
          dailyPlanSchedule: { dailyPlanScheduleId, status },
        }),
      );
      const savedCategory = {
        categoryId: primarySet.category.categoryId,
        categoryName: primarySet.category.categoryName,
      };

      return NextResponse.json(
        {
          message: "Daily training plan already exists for this date.",
          data: {
            category: savedCategory,
            topCategories: [...savedCategories.values()],
            recommendedDifficulty: {
              difficultyId: primarySet.difficultyId,
              difficultyLevel: primarySet.difficultyLevel.difficultyLevel,
              difficultyName: primarySet.difficultyLevel.difficultyName,
            },
            recommendation: {
              overallScorePercent,
              priorityScore:
                candidates.find((candidate) => candidate.categoryId === savedCategory.categoryId)
                  ?.priorityScore ?? 0,
            },
            existingScheduleCount: existing.length,
            existingSchedules,
          },
        },
        { status: 201 },
      );
    }

    const generatedSchedules = planResult.generatedSchedules;

    return NextResponse.json(
      {
        message: "Daily training plan generated successfully.",
        data: {
          ...summary,
          generatedScheduleCount: generatedSchedules.length,
          generatedSchedules,
        },
      },
      { status: 201 },
    );
  },
);