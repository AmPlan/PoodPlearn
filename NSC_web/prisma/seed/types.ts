export type DifficultyLevelValue = 0 | 1 | 2 | 3;

export type SeedCategoryName = "Mixed" | "Naming" | "Comprehension" | "Repetition" | "Spontaneous";

export type NamingQuestionSeed = {
  questionType: "NAMING";
  difficultyLevel: DifficultyLevelValue;
  naming: {
    correctAnswer: string;
    correctAnswerVoiceUrl: string;
    imageUrl: string;
    hint1Text: string;
    hint1VoiceUrl: string;
    hint2Text: string;
    hint2VoiceUrl: string;
  };
};

export type ComprehensionImageQuestionSeed = {
  questionType: "COMPREHENSION_IMAGE";
  difficultyLevel: DifficultyLevelValue;
  comprehensionImage: {
    questionText: string;
    questionVoiceUrl: string;
    correctImageUrl: string;
    wrongImageUrl1: string;
    wrongImageUrl2: string;
  };
};

export type ComprehensionQuestionSeed = {
  questionType: "COMPREHENSION";
  difficultyLevel: DifficultyLevelValue;
  comprehension: {
    customCondition: string | null;
    correctAnswer: boolean | null;
    questionText: string;
    questionVoiceUrl: string;
  };
};

export type RepetitionQuestionSeed = {
  questionType: "REPETITION";
  difficultyLevel: DifficultyLevelValue;
  repetition: {
    text: string;
    textVoiceUrl: string;
  };
};

export type SpontaneousQuestionSeed = {
  questionType: "SPONTANEOUS";
  difficultyLevel: DifficultyLevelValue;
  spontaneous: {
    correctAnswer: string | null;
    correctAnswerVoiceUrl: string;
    questionText: string;
    questionVoiceUrl: string;
    customCondition: string | null;
  };
};

export type SeedQuestion =
  | NamingQuestionSeed
  | ComprehensionImageQuestionSeed
  | ComprehensionQuestionSeed
  | RepetitionQuestionSeed
  | SpontaneousQuestionSeed;

export type SeedTrainingSet = {
  title: string;
  categoryName: SeedCategoryName;
  difficultyLevel: DifficultyLevelValue;
  isStandardAssessment: boolean;
  questions: SeedQuestion[];
};
