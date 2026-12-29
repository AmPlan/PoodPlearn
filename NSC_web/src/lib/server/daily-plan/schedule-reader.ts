import { getQuestionDetail, type QuestionWithVariants } from "./question-detail";

export type DailyPlanScheduleQuestion = QuestionWithVariants & {
  questionId: number;
  questionType: string;
  difficultyId: number | null;
  orderIndex: number;
  setId: number;
  setTitle: string;
};

export type DailyPlanTrainingSet = {
  setId: number;
  title: string;
  category: { categoryId: number; categoryName: string };
  difficultyLevel: {
    difficultyId: number | null;
    difficultyLevel: number;
    difficultyName: string;
  };
};

export type DailyPlanScheduleSnapshot = {
  dailyPlanScheduleId: number;
  status: string;
  scheduledDate: Date;
  sessionId: number | null;
  trainingPlan: {
    trainingPlanId: number;
    planRole: string;
    trainingSet: DailyPlanTrainingSet;
  };
  sessionResult: unknown;
  questions: DailyPlanScheduleQuestion[];
};

export type DailyPlanScheduleResponse = Omit<DailyPlanScheduleSnapshot, "questions"> & {
  trainingSets: Array<{ setId: number; title: string }>;
  questions: Array<{
    questionId: number;
    questionType: string;
    difficultyId: number | null;
    orderIndex: number;
    setId: number;
    setTitle: string;
    detail: ReturnType<typeof getQuestionDetail>;
  }>;
};

export interface DailyPlanScheduleDataSource {
  loadDailyPlanSchedules(patientId: number, targetDate: Date): Promise<DailyPlanScheduleSnapshot[]>;
}

export class DailyPlanScheduleDataError extends Error {
  constructor(message = "Unable to resolve training set for scheduled plan.") {
    super(message);
    this.name = "DailyPlanScheduleDataError";
  }
}

export function createDailyPlanScheduleReader(dataSource: DailyPlanScheduleDataSource) {
  return {
    async readDailyPlans(patientId: number, targetDate: Date): Promise<DailyPlanScheduleResponse[]> {
      const schedules = await dataSource.loadDailyPlanSchedules(patientId, targetDate);

      return schedules.map((schedule) => ({
        dailyPlanScheduleId: schedule.dailyPlanScheduleId,
        status: schedule.status,
        scheduledDate: schedule.scheduledDate,
        sessionId: schedule.sessionId,
        trainingPlan: schedule.trainingPlan,
        sessionResult: schedule.sessionResult,
        trainingSets: [schedule.trainingPlan.trainingSet].map(({ setId, title }) => ({
          setId,
          title,
        })),
        questions: schedule.questions.map((question) => ({
          questionId: question.questionId,
          questionType: question.questionType,
          difficultyId: question.difficultyId,
          orderIndex: question.orderIndex,
          setId: question.setId,
          setTitle: question.setTitle,
          detail: getQuestionDetail(question),
        })),
      }));
    },
  };
}
