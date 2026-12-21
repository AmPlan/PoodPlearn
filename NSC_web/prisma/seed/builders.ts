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

export type NamingAssetGroup = "animals" | "equipments" | "foods";

export function getNamingImageUrl(
  assetGroup: NamingAssetGroup,
  assetSet: number,
  imageName: string,
): string {
  return `/training_images/${assetGroup}/set${assetSet}/${imageName}`;
}

export function makeNamingQuestion(
  difficultyLevel: DifficultyLevelValue,
  assetGroup: NamingAssetGroup,
  assetSet: number,
  imageName: string,
  answer: string,
  audioName: string | null = imageName.replace(/\.[^.]+$/, ""),
): NamingQuestionSeed {
  return {
    questionType: "NAMING",
    difficultyLevel,
    naming: {
      correctAnswer: answer,
      correctAnswerVoiceUrl: audioName
        ? `/training_sounds/${assetGroup}/set${assetSet}/${audioName}.wav`
        : "",
      imageUrl: imageName ? getNamingImageUrl(assetGroup, assetSet, imageName) : "",
      hint1Text: "",
      hint1VoiceUrl: "",
      hint2Text: "",
      hint2VoiceUrl: "",
    },
  };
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

export function makeWorkbookSpontaneousQuestion(
  source: string,
  difficultyLevel: DifficultyLevelValue,
  customCondition: string | null = null,
): SpontaneousQuestionSeed {
  const match = source.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  const questionText = match?.[1]?.trim() ?? source;

  return makeSpontaneousQuestion(difficultyLevel, {
    correctAnswer: match?.[2]?.trim() ?? null,
    correctAnswerVoiceUrl: null,
    questionText,
    questionVoiceUrl: "",
    customCondition,
  });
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
