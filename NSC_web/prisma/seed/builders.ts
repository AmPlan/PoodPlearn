import { z } from "zod";
import type {
  ComprehensionImageQuestionSeed,
  ComprehensionQuestionSeed,
  DifficultyLevelValue,
  NamingQuestionSeed,
  RepetitionQuestionSeed,
  SeedCategoryName,
  SeedQuestion,
  SeedTrainingSet,
  SpontaneousQuestionSeed,
} from "./types";

export function makeNamingQuestion(
  difficultyLevel: DifficultyLevelValue,
  naming: NamingQuestionSeed["naming"],
): NamingQuestionSeed {
  return { questionType: "NAMING", difficultyLevel, naming };
}

export function makeComprehensionImageQuestion(
  difficultyLevel: DifficultyLevelValue,
  comprehensionImage: ComprehensionImageQuestionSeed["comprehensionImage"],
): ComprehensionImageQuestionSeed {
  return { questionType: "COMPREHENSION_IMAGE", difficultyLevel, comprehensionImage };
}

export function makeComprehensionQuestion(
  difficultyLevel: DifficultyLevelValue,
  comprehension: ComprehensionQuestionSeed["comprehension"],
): ComprehensionQuestionSeed {
  return { questionType: "COMPREHENSION", difficultyLevel, comprehension };
}

export function makeRepetitionQuestion(
  difficultyLevel: DifficultyLevelValue,
  repetition: RepetitionQuestionSeed["repetition"],
): RepetitionQuestionSeed {
  return { questionType: "REPETITION", difficultyLevel, repetition };
}

export function makeSpontaneousQuestion(
  difficultyLevel: DifficultyLevelValue,
  spontaneous: SpontaneousQuestionSeed["spontaneous"],
): SpontaneousQuestionSeed {
  return { questionType: "SPONTANEOUS", difficultyLevel, spontaneous };
}

export function makeTrainingSet(input: {
  title: string;
  categoryName: SeedCategoryName;
  difficultyLevel: DifficultyLevelValue;
  questions: SeedQuestion[];
  isStandardAssessment?: boolean;
}): SeedTrainingSet {
  return {
    ...input,
    isStandardAssessment: input.isStandardAssessment ?? false,
  };
}

// Schemas for validating JSON seed data

const difficultyLevel = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

const categoryName = z.enum([
  "Mixed",
  "Naming",
  "Comprehension",
  "Repetition",
  "Spontaneous",
]);

const questionSchema = z.discriminatedUnion("questionType", [
  z.object({
    questionType: z.literal("NAMING"),
    difficultyLevel,
    naming: z.object({
      correctAnswer: z.string(),
      correctAnswerVoiceUrl: z.string(),
      imageUrl: z.string(),
      hint1Text: z.string(),
      hint1VoiceUrl: z.string(),
      hint2Text: z.string(),
      hint2VoiceUrl: z.string(),
    }),
  }),
  z.object({
    questionType: z.literal("COMPREHENSION_IMAGE"),
    difficultyLevel,
    comprehensionImage: z.object({
      questionText: z.string(),
      questionVoiceUrl: z.string(),
      correctImageUrl: z.string(),
      wrongImageUrl1: z.string(),
      wrongImageUrl2: z.string(),
    }),
  }),
  z.object({
    questionType: z.literal("COMPREHENSION"),
    difficultyLevel,
    comprehension: z.object({
      customCondition: z.string().nullable(),
      correctAnswer: z.boolean().nullable(),
      questionText: z.string(),
      questionVoiceUrl: z.string(),
    }),
  }),
  z.object({
    questionType: z.literal("REPETITION"),
    difficultyLevel,
    repetition: z.object({
      text: z.string(),
      textVoiceUrl: z.string(),
    }),
  }),
  z.object({
    questionType: z.literal("SPONTANEOUS"),
    difficultyLevel,
    spontaneous: z.object({
      correctAnswer: z.string().nullable(),
      correctAnswerVoiceUrl: z.string(),
      questionText: z.string(),
      questionVoiceUrl: z.string(),
      customCondition: z.string().nullable(),
    }),
  }),
]);

const trainingSetSchema = z.object({
  title: z.string(),
  categoryName,
  difficultyLevel,
  isStandardAssessment: z.boolean(),
  questions: z.array(questionSchema),
});

const trainingSetsSchema = z.array(trainingSetSchema);

// The return types make TypeScript check the schemas against ./types

export function buildTrainingSetFromJson(value: unknown): SeedTrainingSet {
  return trainingSetSchema.parse(value);
}

export function buildTrainingSetsFromJson(value: unknown): SeedTrainingSet[] {
  return trainingSetsSchema.parse(value);
}