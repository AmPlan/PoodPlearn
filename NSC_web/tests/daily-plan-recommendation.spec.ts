import { expect, test } from "@playwright/test";
import {
  buildInitialAssessmentCandidates,
  calculatePriorityScore,
  summarizeCategories,
  type HistoryEntry,
} from "../src/lib/server/daily-plan/recommendation";

function expectPriorityScore(
  input: {
    averageScorePercent: number;
    averageHintUsed: number;
    averageResponseTime: number;
    trend: number;
  },
  expected: number
) {
  const actual = calculatePriorityScore(
    input.averageScorePercent,
    input.averageHintUsed,
    input.averageResponseTime,
    input.trend
  );
  console.log("[daily-plan priority calculation]", { input, actual, expected });
  expect(actual).toBe(expected);
}

test("scores average percentages using the specified boundaries", () => {
  expectPriorityScore(
    { averageScorePercent: 49.99, averageHintUsed: 0, averageResponseTime: 7, trend: 1 },
    3
  );
  expectPriorityScore(
    { averageScorePercent: 50, averageHintUsed: 0, averageResponseTime: 7, trend: 1 },
    2
  );
  expectPriorityScore(
    { averageScorePercent: 74.99, averageHintUsed: 0, averageResponseTime: 7, trend: 1 },
    2
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7, trend: 1 },
    0
  );
});

test("scores hints, response time, and trend using the specified boundaries", () => {
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0.99, averageResponseTime: 7, trend: 1 },
    0
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 1, averageResponseTime: 7, trend: 1 },
    1
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 2, averageResponseTime: 7, trend: 1 },
    2
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7, trend: 1 },
    0
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7.01, trend: 1 },
    1
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7, trend: -0.01 },
    2
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7, trend: 0 },
    1
  );
  expectPriorityScore(
    { averageScorePercent: 75, averageHintUsed: 0, averageResponseTime: 7, trend: 0.01 },
    0
  );
});

test("does not include the latest score as a priority component", () => {
  expectPriorityScore(
    { averageScorePercent: 60, averageHintUsed: 0, averageResponseTime: 0, trend: 1 },
    2
  );
});

test("calculates category trend from scores ordered over time", () => {
  const makeEntry = (scorePercent: number, daysAfterStart: number): HistoryEntry => ({
    sessionId: daysAfterStart + 1,
    categoryId: 1,
    categoryName: "Naming",
    difficultyId: 1,
    difficultyLevel: 1,
    difficultyName: "Easy",
    totalScore: scorePercent,
    averageResponseTime: 5,
    averageHintUsed: 0,
    questionCount: 1,
    scorePercent,
    endedAt: new Date(Date.UTC(2026, 0, 1 + daysAfterStart)),
  });

  const decliningSummary = summarizeCategories([
    makeEntry(40, 2),
    makeEntry(60, 1),
    makeEntry(80, 0),
  ])[0];
  const improvingSummary = summarizeCategories([
    makeEntry(80, 2),
    makeEntry(60, 1),
    makeEntry(40, 0),
  ])[0];
  console.log("[daily-plan category trend]", {
    decliningScoresInDateOrder: [80, 60, 40],
    decliningSummary: {
      averageScorePercent: decliningSummary.averageScorePercent,
      trend: decliningSummary.trend,
    },
    improvingScoresInDateOrder: [40, 60, 80],
    improvingSummary: {
      averageScorePercent: improvingSummary.averageScorePercent,
      trend: improvingSummary.trend,
    },
  });

  expect(decliningSummary.trend).toBeLessThan(0);
  expect(improvingSummary.trend).toBeGreaterThan(0);
});

test("uses the lowest and highest assessment scores for the initial plan", () => {
  const assessmentResults = [
    {
      categoryId: 1,
      categoryName: "Naming",
      totalScore: 8,
      maxScore: 12,
      recommendedDifficultyId: 2,
    },
    {
      categoryId: 2,
      categoryName: "Comprehension",
      totalScore: 10,
      maxScore: 12,
      recommendedDifficultyId: 3,
    },
    {
      categoryId: 3,
      categoryName: "Repetition",
      totalScore: 2,
      maxScore: 12,
      recommendedDifficultyId: 1,
    },
    {
      categoryId: 4,
      categoryName: "Spontaneous",
      totalScore: 3,
      maxScore: 6,
      recommendedDifficultyId: 2,
    },
  ];
  const candidates = buildInitialAssessmentCandidates(assessmentResults);
  console.log("[daily-plan initial assessment ranking]", {
    assessmentResults,
    rankedCandidates: candidates.map(
      ({ categoryId, categoryName, averageScorePercent, difficultyId }) => ({
        categoryId,
        categoryName,
        averageScorePercent,
        difficultyId,
      })
    ),
  });

  expect(candidates.map(({ categoryId, difficultyId }) => [categoryId, difficultyId])).toEqual([
    [3, 1],
    [4, 2],
    [1, 2],
    [2, 3],
  ]);
});

test("ignores initial assessment categories without a valid maximum score", () => {
  const assessmentResults = [
    {
      categoryId: 1,
      categoryName: "Naming",
      totalScore: 3,
      maxScore: 12,
      recommendedDifficultyId: 1,
    },
    {
      categoryId: 2,
      categoryName: "Comprehension",
      totalScore: 0,
      maxScore: 0,
      recommendedDifficultyId: null,
    },
  ];
  const candidates = buildInitialAssessmentCandidates(assessmentResults);
  console.log("[daily-plan valid assessment categories]", {
    assessmentResults,
    candidates,
  });

  expect(candidates).toMatchObject([{ categoryId: 1, averageScorePercent: 25 }]);
});
