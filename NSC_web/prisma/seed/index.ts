import { trainingSets as namingEasy } from "./sets/naming-easy";
import { trainingSets as namingNormal } from "./sets/naming-normal";
import { trainingSets as namingHard } from "./sets/naming-hard";
import { trainingSets as comprehensionEasy } from "./sets/comprehension-easy";
import { trainingSets as comprehensionNormal } from "./sets/comprehension-normal";
import { trainingSets as comprehensionHard } from "./sets/comprehension-hard";
import { trainingSets as spontaneousEasy } from "./sets/spontaneous-easy";
import { trainingSets as spontaneousNormal } from "./sets/spontaneous-normal";
import { trainingSets as spontaneousHard } from "./sets/spontaneous-hard";
import { trainingSets as repetitionEasy } from "./sets/repetition-easy";
import { trainingSets as repetitionNormal } from "./sets/repetition-normal";
import { trainingSets as repetitionHard } from "./sets/repetition-hard";
import { standardAssessmentSeed } from "./sets/assessment01";
export type { SeedQuestion, SeedTrainingSet } from "./types";

export const seedCategories = [
  "Naming",
  "Repetition",
  "Comprehension",
  "Spontaneous",
  "Mixed",
] as const;

export const seedDifficultyLevels = [
  { difficultyLevel: 1, difficultyName: "Easy" },
  { difficultyLevel: 2, difficultyName: "Medium" },
  { difficultyLevel: 3, difficultyName: "Hard" },
] as const;

export { standardAssessmentSeed };

export const trainingSetSeeds = [
  ...namingEasy,
  ...namingNormal,
  ...namingHard,
  ...comprehensionEasy,
  ...comprehensionNormal,
  ...comprehensionHard,
  ...spontaneousEasy,
  ...spontaneousNormal,
  ...spontaneousHard,
  ...repetitionEasy,
  ...repetitionNormal,
  ...repetitionHard,
];
