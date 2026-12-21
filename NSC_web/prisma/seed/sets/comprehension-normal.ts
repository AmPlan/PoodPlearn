import { makeComprehensionQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type Question = readonly [text: string, answer: boolean | null, condition?: string];

const sets: { title: string; questions: readonly Question[] }[] = [
  {
    title: "Comprehension - Medium",
    questions: [
      ["คุณชื่อ (สมหญิง) ใช่หรือไม่", null],
      ["คุณเป็น ผู้ชาย ใช่หรือไม่", null, "isMale"],
      ["คุณเป็น หมอ ใช่หรือไม่", null],
      ["บ้านของคุณอยู่ที่ กรุงเทพ ใช่หรือไม่", null, "isFromBangkok"],
      ["บ้านของคุณอยู่ที่ ลำปาง ใช่หรือไม่", null, "isFromLampang"],
      ["ตอนนี้คุณกำลังลืมตา ใช่หรือไม่", null],
      ["คุณกินข้าว เมื่อหิว ใช่หรือไม่", true],
      ["สุนัขมี 4 ขา ใช่หรือไม่", true],
      ["ไฟมีความร้อน ใช่หรือไม่", true],
      ["แมวมีปีก ใช่หรือไม่", false],
    ],
  },
  {
    title: "Comprehension - Medium - Set 2",
    questions: [
      ["คุณชื่อ (สมชาย) ใช่หรือไม่", null],
      ["คุณเป็น ผู้หญิง ใช่หรือไม่", null, "isFemale"],
      ["คุณเป็น ตำรวจ ใช่หรือไม่", null],
      ["บ้านของคุณอยู่ที่ กรุงเทพ ใช่หรือไม่", null, "isFromBangkok"],
      ["บ้านของคุณอยู่ที่ ลำปาง ใช่หรือไม่", null, "isFromLampang"],
      ["ตอนนี้คุณกำลังหลับตา ใช่หรือไม่", null],
      ["คุณนอนหลับ เมื่อง่วงนอน ใช่หรือไม่", true],
      ["กล้วยสุกมีสีเหลือง ใช่หรือไม่", true],
      ["มะนาวมีรสหวาน ใช่หรือไม่", false],
      ["สุนัขหมายถึงหมา ใช่หรือไม่", true],
    ],
  },
  {
    title: "Comprehension - Medium - Set 3",
    questions: [
      ["คุณชื่อ (สมหมาย) ใช่หรือไม่", null],
      ["คุณเป็น ผู้ชาย ใช่หรือไม่", null, "isMale"],
      ["คุณเป็น ครู ใช่หรือไม่", null],
      ["บ้านของคุณอยู่ที่ กรุงเทพ ใช่หรือไม่", null, "isFromBangkok"],
      ["บ้านของคุณอยู่ที่ ลำปาง ใช่หรือไม่", null, "isFromLampang"],
      ["ตอนนี้คุณกำลังหลับตา ใช่หรือไม่", null],
      ["คุณนอนหลับ เมื่อหิว ใช่หรือไม่", false],
      ["แมวร้อง เมี้ยวเมี้ยว ใช่หรือไม่", true],
      ["น้ำแข็งมีความเย็น ใช่หรือไม่", true],
      ["พริกมีรสเปรี้ยว ใช่หรือไม่", false],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Comprehension",
    difficultyLevel: 2,
    questions: questions.map(([questionText, correctAnswer, customCondition]) =>
      makeComprehensionQuestion(2, {
        customCondition: customCondition ?? null,
        correctAnswer,
        questionText,
        questionVoiceUrl: "",
      }),
    ),
  }),
);
