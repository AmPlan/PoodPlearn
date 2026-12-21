import namingEasyData from "./sets/naming-easy.json";
import namingNormalData from "./sets/naming-normal.json";
import namingHardData from "./sets/naming-hard.json";
import comprehensionEasyData from "./sets/comprehension-easy.json";
import comprehensionNormalData from "./sets/comprehension-normal.json";
import comprehensionHardData from "./sets/comprehension-hard.json";
import spontaneousEasyData from "./sets/spontaneous-easy.json";
import spontaneousNormalData from "./sets/spontaneous-normal.json";
import spontaneousHardData from "./sets/spontaneous-hard.json";
import repetitionEasyData from "./sets/repetition-easy.json";
import repetitionNormalData from "./sets/repetition-normal.json";
import repetitionHardData from "./sets/repetition-hard.json";
import standardAssessmentData from "./sets/assessment01.json";
import { buildTrainingSetFromJson, buildTrainingSetsFromJson } from "./builders";
export type { SeedQuestion, SeedTrainingSet } from "./types";

export const seedCategories = [
  "Mixed",
  "Naming",
  "Repetition",
  "Comprehension",
  "Spontaneous",
] as const;

export const seedDifficultyLevels = [
  { difficultyLevel: 0, difficultyName: "Mixed" },
  { difficultyLevel: 1, difficultyName: "Easy" },
  { difficultyLevel: 2, difficultyName: "Medium" },
  { difficultyLevel: 3, difficultyName: "Hard" },
] as const;

export const standardAssessmentSeed = buildTrainingSetFromJson(standardAssessmentData);

export const trainingSetSeeds = buildTrainingSetsFromJson([
  ...namingEasyData,
  ...namingNormalData,
  ...namingHardData,
  ...comprehensionEasyData,
  ...comprehensionNormalData,
  ...comprehensionHardData,
  ...spontaneousEasyData,
  ...spontaneousNormalData,
  ...spontaneousHardData,
  ...repetitionEasyData,
  ...repetitionNormalData,
  ...repetitionHardData,
]);
