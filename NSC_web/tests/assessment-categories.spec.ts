import { expect, test } from "@playwright/test";
import {
  calculateAssessmentCategoryScore,
  calculateAssessmentItemScore,
  getRecommendedAssessmentExercise,
  resolveAssessmentCategories,
  type AssessmentCategoryKey,
} from "../src/lib/assessmentCategories";

test("scores correct answers by question difficulty and incorrect answers as zero", () => {
  for (const difficultyLevel of [1, 2, 3]) {
    expect(
      calculateAssessmentItemScore({ difficultyLevel, isCorrect: true })
    ).toEqual({ totalScore: difficultyLevel, maxScore: difficultyLevel });
    expect(
      calculateAssessmentItemScore({ difficultyLevel, isCorrect: false })
    ).toEqual({ totalScore: 0, maxScore: difficultyLevel });
  }
});

test("sums item scores and item maximums without rescaling", () => {
  expect(
    calculateAssessmentCategoryScore([
      { difficultyLevel: 1, isCorrect: true },
      { difficultyLevel: 2, isCorrect: true },
      { difficultyLevel: 3, isCorrect: false },
    ])
  ).toEqual({ totalScore: 3, maxScore: 6 });
});

test("scales 3-level assessment score bands proportionally to category maximum", () => {
  const categories: AssessmentCategoryKey[] = [
    "NAMING",
    "REPETITION",
    "COMPREHENSION",
  ];

  for (const category of categories) {
    for (const maxScore of [7, 10]) {
      expect(
        getRecommendedAssessmentExercise(category, (maxScore * 5) / 12, maxScore)
      ).toBe(1);
      expect(
        getRecommendedAssessmentExercise(category, (maxScore * 6) / 12, maxScore)
      ).toBe(2);
      expect(
        getRecommendedAssessmentExercise(category, (maxScore * 9) / 12, maxScore)
      ).toBe(2);
      expect(
        getRecommendedAssessmentExercise(category, (maxScore * 10) / 12, maxScore)
      ).toBe(3);
    }
  }
});

test("scales spontaneous score bands proportionally to category maximum", () => {
  const maxScore = 6;
  expect(getRecommendedAssessmentExercise("SPONTANEOUS", 2, maxScore)).toBe(1);
  expect(getRecommendedAssessmentExercise("SPONTANEOUS", 3, maxScore)).toBe(2);
  expect(getRecommendedAssessmentExercise("SPONTANEOUS", 4, maxScore)).toBe(2);
  expect(getRecommendedAssessmentExercise("SPONTANEOUS", 5, maxScore)).toBe(3);
});

test("resolves Repetition as the repetition assessment category", async () => {
  const categories = await resolveAssessmentCategories({
    category: {
      findMany: async () => [
        { categoryId: 1, categoryName: "Naming" },
        { categoryId: 2, categoryName: "Comprehension" },
        { categoryId: 3, categoryName: "Repetition" },
        { categoryId: 4, categoryName: "Spontaneous" },
      ],
    },
  });

  expect(categories.find((category) => category.key === "REPETITION")?.categoryId).toBe(3);
});
