import "server-only";

import type { Prisma } from "@/lib/infrastructure/prisma";
import { prisma } from "@/lib/infrastructure/prisma";
import { formatLocalDate } from "../../shared/utils/date-utils";
import {
  buildCategoryCandidates,
  buildHistoryEntries,
  buildInitialAssessmentCandidates,
  pickDifficultyLevel,
  summarizeCategories,
  type AvailableTrainingSet,
  type CategoryCandidate,
} from "./recommendation";

const trainingSetInclude = { category: true, difficultyLevel: true } as const;
const scheduleInclude = {
  trainingPlan: { include: { trainingSet: { include: trainingSetInclude } } },
} as const;

type Database = typeof prisma;
type RecommendationData = Awaited<ReturnType<typeof loadRecommendationData>>;
type AvailableSet = AvailableTrainingSet;
type Schedule = Prisma.DailyPlanScheduleGetPayload<{ include: typeof scheduleInclude }>;
type PlanRole = "MAIN" | "SECONDARY";
type Category = { categoryId: number; categoryName: string };
type Difficulty = { difficultyId: number; difficultyLevel: number; difficultyName: string };
type ScheduleResponse = ReturnType<typeof toScheduleResponse>;

const PLAN_ROLES = ["MAIN", "SECONDARY"] as const satisfies readonly PlanRole[];
const REQUIRED_PLAN_COUNT = PLAN_ROLES.length;

type GeneratedData = {
  category: Category;
  topCategories: CategoryCandidate[];
  recommendedDifficulty: Difficulty;
  recommendation: { overallScorePercent: number; priorityScore: number };
  generatedScheduleCount: number;
  generatedSchedules: ScheduleResponse[];
};

type ExistingData = {
  category: Category;
  topCategories: Category[];
  recommendedDifficulty: Difficulty;
  recommendation: { overallScorePercent: number; priorityScore: number };
  existingScheduleCount: number;
  existingSchedules: ScheduleResponse[];
};

export type DailyPlanResult =
  | { kind: "created"; data: GeneratedData }
  | { kind: "existing"; data: ExistingData }
  | { kind: "conflict"; reason: "NO_DISTINCT_PAIR" }
  | { kind: "not-found"; message: string }
  | { kind: "failure"; message: string };

function loadRecommendationData(db: Database, patientId: number) {
  const include = { ...trainingSetInclude, setQuestions: { select: { questionId: true } } };

  return Promise.all([
    db.sessionCategoryResult.findMany({
      where: { sessionResult: { patientId }, endedAt: { not: null } },
      include: { trainingSet: { include } },
      orderBy: { endedAt: "desc" },
      take: 20,
    }),
    db.trainingSet.findMany({
      where: { deletedAt: null, isStandardAssessment: false },
      include,
      orderBy: [{ categoryId: "asc" }, { difficultyId: "asc" }, { setId: "asc" }],
    }),
    db.difficultyLevel.findMany({ orderBy: { difficultyLevel: "asc" } }),
  ]);
}

async function loadAssessmentRanking(db: Database, patientId: number) {
  const assessment = await db.assessmentResult.findFirst({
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

async function buildRecommendation(
  db: Database,
  patientId: number,
  [results, availableSets, difficultyLevels]: RecommendationData,
) {
  const history = buildHistoryEntries(results);
  const ranking = history.length === 0 ? await loadAssessmentRanking(db, patientId) : [];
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

function pickTrainingSets(
  categories: Array<{ categoryId: number; difficultyId?: number | null }>,
  sets: AvailableSet[],
  difficultyId: number,
) {
  const setsByCategory = new Map<number, AvailableSet[]>();
  for (const set of sets) {
    const categorySets = setsByCategory.get(set.categoryId);
    if (categorySets) categorySets.push(set);
    else setsByCategory.set(set.categoryId, [set]);
  }

  const picked = categories.flatMap((category) => {
    const categorySets = setsByCategory.get(category.categoryId) ?? [];
    const target = category.difficultyId ?? difficultyId;
    const eligible = categorySets.filter((set) => set.difficultyId === target);
    const candidates = eligible.length > 0 ? eligible : categorySets;
    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    return selected ? [selected] : [];
  });

  return picked.length === REQUIRED_PLAN_COUNT && picked[0].categoryId !== picked[1].categoryId
    ? picked
    : null;
}

function toScheduleResponse(schedule: Schedule) {
  const { scheduledDate, trainingPlan, dailyPlanScheduleId, status } = schedule;
  const { trainingPlanId, planRole, trainingSet } = trainingPlan;
  return {
    scheduledDate,
    planRole,
    trainingPlan: {
      trainingPlanId,
      planRole,
      trainingSetId: trainingSet.setId,
      trainingPlanTitle: trainingSet.title,
    },
    dailyPlanSchedule: { dailyPlanScheduleId, status },
  };
}

const toCategory = ({ categoryId, categoryName }: Category) => ({ categoryId, categoryName });
const toDifficulty = ({ difficultyId, difficultyLevel, difficultyName }: Difficulty) => ({
  difficultyId,
  difficultyLevel,
  difficultyName,
});

async function loadExistingSchedules(
  tx: Prisma.TransactionClient,
  patientId: number,
  targetDate: Date,
) {
  return tx.dailyPlanSchedule.findMany({
    where: {
      trainingPlan: { patientId },
      scheduledDate: targetDate,
      status: { in: ["PENDING", "COMPLETED"] },
    },
    include: scheduleInclude,
    orderBy: { trainingPlan: { planRole: "asc" } },
  });
}

async function createTrainingPlan(
  tx: Prisma.TransactionClient,
  patientId: number,
  setId: number,
  planRole: PlanRole,
) {
  return tx.trainingPlan.create({
    data: { patientId, trainingSetId: setId, planRole },
    select: { trainingPlanId: true },
  });
}

async function replacePendingPartialPlan(
  tx: Prisma.TransactionClient,
  patientId: number,
  targetDate: Date,
  existing: Schedule,
  trainingSets: AvailableSet[],
) {
  for (const [index, planRole] of PLAN_ROLES.entries()) {
    const { trainingPlanId } = await createTrainingPlan(
      tx,
      patientId,
      trainingSets[index].setId,
      planRole,
    );

    if (existing.trainingPlan.planRole === planRole) {
      await tx.dailyPlanSchedule.update({
        where: { dailyPlanScheduleId: existing.dailyPlanScheduleId },
        data: { trainingPlanId },
      });
    } else {
      await tx.dailyPlanSchedule.create({
        data: { trainingPlanId, scheduledDate: targetDate, status: "PENDING" },
      });
    }
  }

  await tx.trainingPlan.deleteMany({
    where: { trainingPlanId: existing.trainingPlanId, dailyPlanSchedules: { none: {} } },
  });

  return loadExistingSchedules(tx, patientId, targetDate);
}

async function createPlanPair(
  tx: Prisma.TransactionClient,
  patientId: number,
  targetDate: Date,
  trainingSets: AvailableSet[],
) {
  const schedules: Schedule[] = [];

  for (const [index, set] of trainingSets.entries()) {
    const planRole = PLAN_ROLES[index];
    const plan = await createTrainingPlan(tx, patientId, set.setId, planRole);
    const schedule = await tx.dailyPlanSchedule.create({
      data: { trainingPlanId: plan.trainingPlanId, scheduledDate: targetDate, status: "PENDING" },
      include: scheduleInclude,
    });
    schedules.push(schedule);
  }

  return schedules;
}

async function findOrCreatePlanPair(
  db: Database,
  patientId: number,
  targetDate: Date,
  trainingSets: AvailableSet[] | null,
) {
  return db.$transaction(async (tx) => {
    const dateKey = formatLocalDate(targetDate, "UTC");
    await tx.$queryRaw`
      SELECT 1 AS locked
      FROM (
        SELECT pg_advisory_xact_lock(${patientId}, hashtext(${dateKey}))
      ) AS transaction_lock
    `;

    const existing = await loadExistingSchedules(tx, patientId, targetDate);
    if (existing.length > 0) {
      const partialPending =
        existing.length === 1 &&
        existing[0].status === "PENDING" &&
        (existing[0].trainingPlan.planRole === "MAIN" ||
          existing[0].trainingPlan.planRole === "SECONDARY");

      if (!partialPending) return { kind: "existing" as const, schedules: existing };

      const otherStatusCount = await tx.dailyPlanSchedule.count({
        where: {
          trainingPlan: { patientId },
          scheduledDate: targetDate,
          status: { notIn: ["PENDING", "COMPLETED"] },
        },
      });
      if (otherStatusCount > 0) return { kind: "existing" as const, schedules: existing };
      if (!trainingSets) return { kind: "conflict" as const };

      return {
        kind: "existing" as const,
        schedules: await replacePendingPartialPlan(
          tx,
          patientId,
          targetDate,
          existing[0],
          trainingSets,
        ),
      };
    }

    if (!trainingSets) return { kind: "conflict" as const };
    return {
      kind: "created" as const,
      schedules: await createPlanPair(tx, patientId, targetDate, trainingSets),
    };
  });
}

export async function generateDailyPlan(
  { patientId, targetDate }: { patientId: number; targetDate: Date },
  db: Database = prisma,
): Promise<DailyPlanResult> {
  const recommendationData = await loadRecommendationData(db, patientId);
  const [, availableSets, difficultyLevels] = recommendationData;

  if (availableSets.length === 0 || difficultyLevels.length === 0) {
    return { kind: "not-found", message: "No training content is available." };
  }

  const recommendation = await buildRecommendation(db, patientId, recommendationData);
  if (!recommendation) {
    return { kind: "failure", message: "Unable to determine a difficulty level." };
  }

  const topCategories = recommendation.candidates.slice(0, 2);
  const trainingSets = pickTrainingSets(
    topCategories,
    availableSets,
    recommendation.difficulty.difficultyId,
  );
  const planPair = await findOrCreatePlanPair(db, patientId, targetDate, trainingSets);

  if (planPair.kind === "conflict") {
    return { kind: "conflict", reason: "NO_DISTINCT_PAIR" };
  }

  if (planPair.kind === "existing") {
    const [primary] = planPair.schedules;
    const category = toCategory(primary.trainingPlan.trainingSet.category);
    const savedCategories = new Map<number, Category>(
      planPair.schedules.map(({ trainingPlan }) => {
        const saved = toCategory(trainingPlan.trainingSet.category);
        return [saved.categoryId, saved];
      }),
    );

    return {
      kind: "existing",
      data: {
        category,
        topCategories: [...savedCategories.values()],
        recommendedDifficulty: toDifficulty(primary.trainingPlan.trainingSet.difficultyLevel),
        recommendation: {
          overallScorePercent: recommendation.overallScorePercent,
          priorityScore:
            recommendation.candidates.find(
              (candidate) => candidate.categoryId === category.categoryId,
            )?.priorityScore ?? 0,
        },
        existingScheduleCount: planPair.schedules.length,
        existingSchedules: planPair.schedules.map(toScheduleResponse),
      },
    };
  }

  const [mainCategory] = topCategories;
  const [mainSet] = trainingSets ?? [];
  return {
    kind: "created",
    data: {
      category: toCategory(mainCategory),
      topCategories,
      recommendedDifficulty: toDifficulty(mainSet.difficultyLevel),
      recommendation: {
        overallScorePercent: recommendation.overallScorePercent,
        priorityScore: mainCategory.priorityScore,
      },
      generatedScheduleCount: planPair.schedules.length,
      generatedSchedules: planPair.schedules.map(toScheduleResponse),
    },
  };
}
