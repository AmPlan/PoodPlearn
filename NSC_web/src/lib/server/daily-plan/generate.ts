import type { Prisma } from "@/lib/infrastructure/prisma";

import { addDays } from "../../shared/utils/date-utils";
import {
  type CategoryCandidate,
  type GeneratedDailyPlan,
  REVIEW_PLAN_DAYS,
  REVIEW_PLAN_STATUS,
} from "./recommendation";

type GenerateParams = {
  patientId: number;
  targetDate: Date;
  categoryCandidates: CategoryCandidate[];
  recommendedDifficultyId: number;
};

/**
 * Replaces any pending/in-review schedules in the upcoming review window with
 * a fresh MAIN + SECONDARY pair for each day, alternating through the ranked
 * category candidates.
 */
export async function regenerateReviewSchedule(
  tx: Prisma.TransactionClient,
  { patientId, targetDate, categoryCandidates, recommendedDifficultyId }: GenerateParams,
): Promise<GeneratedDailyPlan[]> {
  if (categoryCandidates.length === 0) {
    throw new Error("No category candidates to schedule.");
  }

  await deleteUpcomingSchedules(tx, patientId, targetDate);

  const trainingSets = await tx.trainingSet.findMany({
    where: {
      categoryId: { in: categoryCandidates.map((c) => c.categoryId) },
      difficultyId: recommendedDifficultyId,
      deletedAt: null,
      isStandardAssessment: false,
    },
    include: { category: true, difficultyLevel: true },
    orderBy: { setId: "asc" },
    distinct: ["categoryId"], // the lowest setId in each category
  });
  const setByCategoryId = new Map(trainingSets.map((set) => [set.categoryId, set]));

  const pairCount = Math.ceil(categoryCandidates.length / 2);
  const generated: GeneratedDailyPlan[] = [];

  for (let day = 0; day < REVIEW_PLAN_DAYS; day += 1) {
    const scheduledDate = addDays(targetDate, day);
    const pairIndex = day % pairCount;

    // Pair from both ends of the ranking: first with last, and so on inward.
    const slots = [
      { planRole: "MAIN", candidate: categoryCandidates[pairIndex] },
      {
        planRole: "SECONDARY",
        candidate: categoryCandidates[categoryCandidates.length - 1 - pairIndex],
      },
    ] as const;

    for (const { planRole, candidate } of slots) {
      const set = setByCategoryId.get(candidate.categoryId);
      if (!set) {
        throw new Error("Unable to find a training set for the selected category and difficulty.");
      }

      const { trainingPlan, ...schedule } = await tx.dailyPlanSchedule.create({
        data: {
          scheduledDate,
          status: REVIEW_PLAN_STATUS,
          trainingPlan: { create: { patientId, trainingSetId: set.setId, planRole } },
        },
        include: { trainingPlan: true },
      });

      generated.push({
        scheduledDate,
        planRole,
        trainingPlan: {
          trainingPlanId: trainingPlan.trainingPlanId,
          categoryId: set.categoryId,
          difficultyId: set.difficultyId,
          planRole: trainingPlan.planRole,
          category: {
            categoryId: set.category.categoryId,
            categoryName: set.category.categoryName,
          },
          difficultyLevel: {
            difficultyId: set.difficultyId,
            difficultyLevel: set.difficultyLevel.difficultyLevel,
            difficultyName: set.difficultyLevel.difficultyName,
          },
        },
        dailyPlanSchedule: {
          dailyPlanScheduleId: schedule.dailyPlanScheduleId,
          status: schedule.status,
        },
      });
    }
  }

  return generated;
}

async function deleteUpcomingSchedules(
  tx: Prisma.TransactionClient,
  patientId: number,
  from: Date,
) {
  const schedules = await tx.dailyPlanSchedule.findMany({
    where: {
      trainingPlan: { patientId },
      scheduledDate: { gte: from, lt: addDays(from, REVIEW_PLAN_DAYS) },
      status: { in: ["PENDING", REVIEW_PLAN_STATUS] },
    },
    select: { dailyPlanScheduleId: true, trainingPlanId: true },
  });
  if (schedules.length === 0) return;

  // Schedules go first because they reference the training plans.
  await tx.dailyPlanSchedule.deleteMany({
    where: { dailyPlanScheduleId: { in: schedules.map((s) => s.dailyPlanScheduleId) } },
  });
  await tx.trainingPlan.deleteMany({
    where: { trainingPlanId: { in: schedules.map((s) => s.trainingPlanId) } },
  });
}