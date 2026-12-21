import { makeRepetitionQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

const sets = [
  {
    title: "Repetition - Easy",
    questions: ["หมา", "ปลา", "หมู", "เสื้อ", "หวี", "เก้าอี้", "ปากกา", "กล้วยหอม", "กินข้าว", "ไข่ต้ม"],
  },
  {
    title: "Repetition - Easy - Set 2",
    questions: ["แมว", "ไก่", "วัว", "โต๊ะ", "ส้ม", "รถยนต์", "ช้อนส้อม", "กางเกง", "ดอกไม้", "อาบน้ำ"],
  },
  {
    title: "Repetition - Easy - Set 3",
    questions: ["เตียง", "เป็ด", "ช้าง", "ข้าว", "สิบ", "เครื่องบิน", "แปรงฟัน", "แก้วน้ำ", "พัดลม", "รองเท้า"],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Repetition",
    difficultyLevel: 1,
    questions: questions.map((text) => makeRepetitionQuestion(1, { text, textVoiceUrl: "" })),
  }),
);
