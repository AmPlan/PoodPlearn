import {
  getNamingImageUrl,
  makeComprehensionImageQuestion,
  makeComprehensionQuestion,
  makeNamingQuestion,
  makeRepetitionQuestion,
  makeSpontaneousQuestion,
  makeTrainingSet,
  type NamingAssetGroup,
} from "../builders";

type ImageAsset = readonly [group: NamingAssetGroup, assetSet: number, image: string];
type AssessmentImageItem = readonly [
  answer: string,
  correct: ImageAsset,
  wrong1: ImageAsset,
  wrong2: ImageAsset,
];

const imageChoiceItems: readonly AssessmentImageItem[] = [
  ["กล้วย", ["foods", 1, "banana.png"], ["foods", 1, "orange.png"], ["foods", 1, "apple.png"]],
  [
    "เก้าอี้",
    ["equipments", 3, "chair.png"],
    ["equipments", 2, "bed.png"],
    ["equipments", 3, "table.png"],
  ],
  ["แมว", ["animals", 1, "cat.png"], ["animals", 2, "dog.png"], ["animals", 2, "crocodile.png"]],
  [
    "พัดลม",
    ["equipments", 3, "fan.png"],
    ["equipments", 3, "television.png"],
    ["equipments", 2, "lamp.png"],
  ],
];

const imageChoiceQuestions = imageChoiceItems.map(
  ([
    answer,
    [group, assetSet, image],
    [wrong1Group, wrong1Set, wrong1Image],
    [wrong2Group, wrong2Set, wrong2Image],
  ]) =>
    makeComprehensionImageQuestion(1, {
      questionText: `ชี้รูป ${answer}`,
      questionVoiceUrl: "/training_sounds/Point_Image_Question.wav",
      correctImageUrl: getNamingImageUrl(group, assetSet, image),
      wrongImageUrl1: getNamingImageUrl(wrong1Group, wrong1Set, wrong1Image),
      wrongImageUrl2: getNamingImageUrl(wrong2Group, wrong2Set, wrong2Image),
    }),
);

type AssessmentYesNoItem = readonly [
  questionText: string,
  answer: boolean | null,
  condition: string | null,
];

const yesNoItems: readonly AssessmentYesNoItem[] = [
  ["คุณเป็น ผู้ชาย ใช่หรือไม่", null, "isMale"],
  ["บ้านของคุณอยู่ที่ ลำปาง ใช่หรือไม่", null, "isFromLampang"],
  ["ช้างตัวเล็กกว่ามด ใช่หรือไม่", false, null],
  ["เดือนพฤษภาคมมาก่อนเดือนมีนาคม ใช่หรือไม่", false, null],
  ["คุณกินส้มโดยไม่ปลอกเปลือก ใช่หรือไม่", null, null],
  ["อากาศร้อนมากในช่วงเดือนธันวาคม ใช่หรือไม่", false, null],
];

const assessmentQuestions = [
  makeSpontaneousQuestion(1, {
    correctAnswer: null,
    correctAnswerVoiceUrl: null,
    questionText: "คุณชื่ออะไร",
    questionVoiceUrl: "",
    customCondition: "patientName",
  }),
  makeSpontaneousQuestion(1, {
    correctAnswer: null,
    correctAnswerVoiceUrl: null,
    questionText: "คุณนามสกุลอะไร",
    questionVoiceUrl: "",
    customCondition: "patientLastName",
  }),
  makeSpontaneousQuestion(1, {
    correctAnswer: null,
    correctAnswerVoiceUrl: null,
    questionText: "บ้านของคุณอยู่ที่จังหวัดอะไร",
    questionVoiceUrl: "",
    customCondition: "patientProvince",
  }),
  makeSpontaneousQuestion(1, {
    correctAnswer: "เจ็ดวัน",
    correctAnswerVoiceUrl: null,
    questionText: "หนึ่งสัปดาห์มีกี่วัน",
    questionVoiceUrl: "",
    customCondition: null,
  }),
  makeSpontaneousQuestion(1, {
    correctAnswer: "เค็ม",
    correctAnswerVoiceUrl: null,
    questionText: "เกลือมีรส…",
    questionVoiceUrl: "",
    customCondition: null,
  }),
  makeSpontaneousQuestion(1, {
    correctAnswer: "กินข้าว",
    correctAnswerVoiceUrl: null,
    questionText: "คุณทำอะไรเมื่อหิวข้าว",
    questionVoiceUrl: "",
    customCondition: null,
  }),
  ...imageChoiceQuestions,
  ...yesNoItems.map(([questionText, answer, condition]) =>
    makeComprehensionQuestion(1, {
      customCondition: condition,
      correctAnswer: answer,
      questionText,
      questionVoiceUrl: "",
    }),
  ),
  ...[
    "เตียง",
    "แตงโม",
    "โทรศัพท์",
    "รถติดบนถนน",
    "เมื่อคืนฝนตกหนักมาก",
    "แม่ไปซื้อกับข้าวที่ตลาด",
    "การฝึกพูดทุกวันช่วยให้พูดเก่งขึ้น",
  ].map((text) => makeRepetitionQuestion(1, { text, textVoiceUrl: "" })),
  makeNamingQuestion(1, "animals", 1, "cat.png", "แมว"),
  makeNamingQuestion(1, "animals", 2, "crocodile.png", "จระเข้"),
  makeNamingQuestion(1, "equipments", 1, "pant.png", "กางเกง"),
  makeNamingQuestion(1, "equipments", 3, "comb.png", "หวี"),
  makeNamingQuestion(1, "equipments", 3, "telephone.png", "โทรศัพท์"),
  makeNamingQuestion(1, "foods", 1, "apple.png", "แอปเปิ้ล"),
  makeNamingQuestion(1, "foods", 3, "boiled_egg.png", "ไข่ต้ม"),
];

export const standardAssessmentSeed = makeTrainingSet({
  title: "Standard Assessment - Workbook",
  categoryName: "Naming",
  difficultyLevel: 1,
  isStandardAssessment: true,
  questions: assessmentQuestions,
});
