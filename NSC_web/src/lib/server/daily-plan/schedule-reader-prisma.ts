import "server-only";

import { prisma } from "@/lib/infrastructure/prisma";
import { DailyPlanScheduleDataError, type DailyPlanScheduleSnapshot } from "./schedule-reader";

const trainingSetInclude = { category: true, difficultyLevel: true } as const;

type Database = typeof prisma;

export function createPrismaDailyPlanScheduleDataSource(db: Database = prisma) {
  return {
    async loadDailyPlanSchedules(
      patientId: number,
      targetDate: Date,
    ): Promise<DailyPlanScheduleSnapshot[]> {
      const schedules = await db.dailyPlanSchedule.findMany({
        where: { trainingPlan: { patientId }, scheduledDate: targetDate },
        include: {
          trainingPlan: { include: { trainingSet: { include: trainingSetInclude } } },
          sessionResult: {
            include: { sessionCategoryResult: { include: { trainingSet: true } } },
          },
        },
        orderBy: { trainingPlan: { planRole: "asc" } },
      });

      if (schedules.length === 0) return [];

      const missingSetIds = schedules
        .filter(({ trainingPlan }) => trainingPlan.trainingSet === null)
        .map(({ trainingPlan }) => trainingPlan.trainingSetId);
      const fallbackSets =
        missingSetIds.length === 0
          ? []
          : await db.trainingSet.findMany({
              where: { setId: { in: missingSetIds } },
              include: trainingSetInclude,
            });
      const fallbackById = new Map(fallbackSets.map((set) => [set.setId, set]));

      const resolvedSets = schedules.map(({ trainingPlan }) => {
        const trainingSet = trainingPlan.trainingSet ?? fallbackById.get(trainingPlan.trainingSetId);
        if (!trainingSet) throw new DailyPlanScheduleDataError();
        return trainingSet;
      });

      const questions = await db.trainingSetQuestion.findMany({
        where: { setId: { in: resolvedSets.map(({ setId }) => setId) } },
        include: {
          trainingSet: { select: { setId: true, title: true } },
          question: {
            include: {
              namingQuestions: true,
              comprehensionImageQuestions: true,
              ComprehensionQuestion: true,
              repetitionQuestions: true,
              spontaneousQuestions: true,
            },
          },
        },
        orderBy: { orderIndex: "asc" },
      });
      const questionsBySetId = new Map<number, typeof questions>();
      for (const question of questions) {
        const setQuestions = questionsBySetId.get(question.setId);
        if (setQuestions) setQuestions.push(question);
        else questionsBySetId.set(question.setId, [question]);
      }

      return schedules.map((schedule, index) => {
        const trainingSet = resolvedSets[index];
        return {
          dailyPlanScheduleId: schedule.dailyPlanScheduleId,
          status: schedule.status,
          scheduledDate: schedule.scheduledDate,
          sessionId: schedule.sessionId,
          trainingPlan: {
            trainingPlanId: schedule.trainingPlan.trainingPlanId,
            planRole: schedule.trainingPlan.planRole,
            trainingSet,
          },
          sessionResult: schedule.sessionResult,
          questions: (questionsBySetId.get(trainingSet.setId) ?? []).map((item) => ({
            questionId: item.question.questionId,
            questionType: item.question.questionType,
            difficultyId: item.question.difficultyId,
            orderIndex: item.orderIndex,
            setId: item.trainingSet.setId,
            setTitle: item.trainingSet.title,
            namingQuestions: item.question.namingQuestions,
            comprehensionImageQuestions: item.question.comprehensionImageQuestions,
            ComprehensionQuestion: item.question.ComprehensionQuestion,
            repetitionQuestions: item.question.repetitionQuestions,
            spontaneousQuestions: item.question.spontaneousQuestions,
          })),
        };
      });
    },
  };
}

