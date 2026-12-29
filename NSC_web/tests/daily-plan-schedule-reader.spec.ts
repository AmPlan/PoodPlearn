import { expect, test } from "@playwright/test";
import {
  createDailyPlanScheduleReader,
  DailyPlanScheduleDataError,
  type DailyPlanScheduleDataSource,
} from "../src/lib/server/daily-plan/schedule-reader";

const question = {
  questionId: 11,
  questionType: "NAMING",
  difficultyId: 2,
  orderIndex: 1,
  setId: 7,
  setTitle: "Naming set",
  namingQuestions: [
    {
      correctAnswer: "แมว",
      correctAnswerVoiceUrl: "/cat.mp3",
      imageUrl: "/cat.png",
      hint1Text: "สัตว์เลี้ยง",
      hint1VoiceUrl: "/hint-1.mp3",
      hint2Text: "ร้องเหมียว",
      hint2VoiceUrl: "/hint-2.mp3",
    },
  ],
  comprehensionImageQuestions: [],
  ComprehensionQuestion: [],
  repetitionQuestions: [],
  spontaneousQuestions: [],
};

const schedule = {
  dailyPlanScheduleId: 1,
  status: "PENDING",
  scheduledDate: new Date("2026-12-29T00:00:00.000Z"),
  sessionId: null,
  trainingPlan: {
    trainingPlanId: 2,
    planRole: "MAIN",
    trainingSet: {
      setId: 7,
      title: "Naming set",
      category: { categoryId: 3, categoryName: "Naming" },
      difficultyLevel: { difficultyId: 2, difficultyLevel: 2, difficultyName: "Medium" },
    },
  },
  sessionResult: null,
  questions: [question],
};

test("returns an empty response when no schedules match", async () => {
  const dataSource: DailyPlanScheduleDataSource = {
    loadDailyPlanSchedules: async () => [],
  };

  await expect(
    createDailyPlanScheduleReader(dataSource).readDailyPlans(42, schedule.scheduledDate),
  ).resolves.toEqual([]);
});

test("maps a schedule and its questions through the reader interface", async () => {
  const dataSource: DailyPlanScheduleDataSource = {
    loadDailyPlanSchedules: async () => [schedule],
  };

  await expect(
    createDailyPlanScheduleReader(dataSource).readDailyPlans(42, schedule.scheduledDate),
  ).resolves.toMatchObject([
    {
      dailyPlanScheduleId: 1,
      trainingSets: [{ setId: 7, title: "Naming set" }],
      questions: [
        {
          questionId: 11,
          questionType: "NAMING",
          detail: { type: "NAMING", correctAnswer: "แมว", imageUrl: "/cat.png" },
        },
      ],
    },
  ]);
});

test("exposes missing training-set data as a typed reader error", () => {
  const error = new DailyPlanScheduleDataError();

  expect(error).toBeInstanceOf(Error);
  expect(error.name).toBe("DailyPlanScheduleDataError");
  expect(error.message).toBe("Unable to resolve training set for scheduled plan.");
});
