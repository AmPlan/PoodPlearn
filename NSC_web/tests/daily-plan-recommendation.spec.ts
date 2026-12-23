import { expect, test } from "@playwright/test";
import {
  buildInitialAssessmentCandidates,
  calculatePriorityScore,
  summarizeCategories,
  type HistoryEntry,
} from "../src/lib/daily-plan/recommendation";

test("scores average percentages using the specified boundaries", () => {
  expect(calculatePriorityScore(49.99, 0, 7, 1)).toBe(3);
  expect(calculatePriorityScore(50, 0, 7, 1)).toBe(2);
  expect(calculatePriorityScore(74.99, 0, 7, 1)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 1)).toBe(0);
});

test("scores hints, response time, and trend using the specified boundaries", () => {
  expect(calculatePriorityScore(75, 0.99, 7, 1)).toBe(0);
  expect(calculatePriorityScore(75, 1, 7, 1)).toBe(1);
  expect(calculatePriorityScore(75, 2, 7, 1)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 1)).toBe(0);
  expect(calculatePriorityScore(75, 0, 7.01, 1)).toBe(1);
  expect(calculatePriorityScore(75, 0, 7, -0.01)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 0)).toBe(1);
  expect(calculatePriorityScore(75, 0, 7, 0.01)).toBe(0);
});

test("does not include the latest score as a priority component", () => {
  expect(calculatePriorityScore(60, 0, 0, 1)).toBe(2);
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

  expect(decliningSummary.trend).toBeLessThan(0);
  expect(improvingSummary.trend).toBeGreaterThan(0);
});

test("uses the lowest and highest assessment scores for the initial plan", () => {
  const candidates = buildInitialAssessmentCandidates([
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
  ]);

  expect(candidates.map(({ categoryId, difficultyId }) => [categoryId, difficultyId])).toEqual([
    [3, 1],
    [4, 2],
    [1, 2],
    [2, 3],
  ]);
});

test("ignores initial assessment categories without a valid maximum score", () => {
  expect(
    buildInitialAssessmentCandidates([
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
    ]),
  ).toMatchObject([{ categoryId: 1, averageScorePercent: 25 }]);
});
