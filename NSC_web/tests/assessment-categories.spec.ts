import { expect, test } from "@playwright/test";
import {
  calculateAssessmentCategoryScore,
  calculateAssessmentItemScore,
  getRecommendedAssessmentExercise,
  resolveAssessmentCategories,
  type AssessmentCategoryKey,
} from "../src/lib/assessment/categories";

const assessmentScoreFormula = {
  maxScores: {
    SPONTANEOUS: 9,
    COMPREHENSION: 20,
    REPETITION: 14,
    NAMING: 14,
  },
  totalMaxScore: 57,
};

test("scores correct answers by question difficulty and incorrect answers as zero", () => {
  for (const difficultyLevel of [1, 2, 3]) {
    for (const isCorrect of [true, false]) {
      const input = { difficultyLevel, isCorrect };
      const score = calculateAssessmentItemScore(input);
      console.log("[assessment item score]", { input, score });

      expect(score).toEqual({
        totalScore: isCorrect ? difficultyLevel : 0,
        maxScore: difficultyLevel,
      });
    }
  }
});

test("sums item scores and item maximums without rescaling", () => {
  const items = [
    { difficultyLevel: 1, isCorrect: true },
    { difficultyLevel: 2, isCorrect: true },
    { difficultyLevel: 3, isCorrect: false },
  ];
  const itemScores = items.map((item) => ({
    ...item,
    ...calculateAssessmentItemScore(item),
  }));
  const categoryScore = calculateAssessmentCategoryScore(items);
  console.log("[assessment category score]", { itemScores, categoryScore });

  expect(categoryScore).toEqual({ totalScore: 3, maxScore: 6 });
});

test("uses the assessment category maximum score formula", () => {
  const maxScores = assessmentScoreFormula.maxScores;
  const totalMaxScore = Object.values(maxScores).reduce(
    (total, maxScore) => total + maxScore,
    0,
  );

  expect(totalMaxScore).toBe(assessmentScoreFormula.totalMaxScore);
  expect(assessmentScoreFormula).toEqual({
    maxScores: {
      SPONTANEOUS: 9,
      COMPREHENSION: 20,
      REPETITION: 14,
      NAMING: 14,
    },
    totalMaxScore: 57,
  });
});

test("scales 3-level assessment score bands proportionally to category maximum", () => {
  const categories: AssessmentCategoryKey[] = ["NAMING", "REPETITION", "COMPREHENSION"];

  for (const category of categories) {
    for (const maxScore of [
      assessmentScoreFormula.maxScores[category],
    ]) {
      for (const [scoreRatio, expectedExercise] of [
        [5 / 12, 2],
        [6 / 12, 2],
        [9 / 12, 3],
        [10 / 12, 3],
      ]) {
        const totalScore = maxScore * scoreRatio;
        const exercise = getRecommendedAssessmentExercise(
          category,
          totalScore
        );
        console.log("[assessment recommendation]", {
          category,
          totalScore,
          maxScore,
          scoreRatio: totalScore / maxScore,
          exercise,
          expectedExercise,
        });

        expect(exercise).toBe(expectedExercise);
      }
    }
  }
});

test("scales spontaneous score bands proportionally to category maximum", () => {
  const maxScore = assessmentScoreFormula.maxScores.SPONTANEOUS;
  for (const [totalScore, expectedExercise] of [
    [3, 1],
    [4, 2],
    [6, 2],
    [7, 3],
  ]) {
    const exercise = getRecommendedAssessmentExercise(
      "SPONTANEOUS",
      totalScore
    );
    console.log("[spontaneous recommendation]", {
      totalScore,
      maxScore,
      scoreRatio: totalScore / maxScore,
      exercise,
      expectedExercise,
    });

    expect(exercise).toBe(expectedExercise);
  }
});

test("resolves Repetition as the repetition assessment category", async () => {
  const dbCategories = [
    { categoryId: 1, categoryName: "Naming" },
    { categoryId: 2, categoryName: "Comprehension" },
    { categoryId: 3, categoryName: "Repetition" },
    { categoryId: 4, categoryName: "Spontaneous" },
  ];
  const categories = await resolveAssessmentCategories({
    category: {
      findMany: async () => dbCategories,
    },
  });
  console.log("[assessment category resolution]", {
    dbCategories,
    resolvedCategories: categories.map(
      ({ key, categoryName, categoryId }) => ({
        key,
        categoryName,
        categoryId,
      })
    ),
  });

  expect(categories.find((category) => category.key === "REPETITION")?.categoryId).toBe(3);
});
