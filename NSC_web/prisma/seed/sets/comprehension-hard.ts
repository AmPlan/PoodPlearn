import { makeComprehensionQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type Question = readonly [text: string, answer: boolean | null];

const sets: { title: string; questions: readonly Question[] }[] = [
  {
    title: "Comprehension - Hard",
    questions: [
      ["ช้างตัวเล็กกว่ามด ใช่หรือไม่", false],
      ["หู ใช้สำหรับฟังเสียง ใช่หรือไม่", true],
      ["มือ ใช้สำหรับหยิบจับสิ่งของ ใช่หรือไม่", true],
      ["แปรงสีฟันใช้สำหรับสระผม ใช่หรือไม่", false],
      ["ร่มใช้สำหรับกันฝน ใช่หรือไม่", true],
      ["โทรศัพท์ใช้สำหรับดูเวลาและคุยสาย ใช่หรือไม่", true],
      ["แว่นตาใช้สำหรับใส่ที่ปาก ใช่หรือไม่", false],
      ["วันเสาร์มาก่อนวันศุกร์ ใช่หรือไม่", false],
      ["เราต้องถุงเท้าก่อนใส่รองเท้า ใช่หรือไม่", true],
      ["เดือนกุมภาพันธ์มาก่อนเดือนกันยายน ใช่หรือไม่", true],
    ],
  },
  {
    title: "Comprehension - Hard - Set 2",
    questions: [
      ["ปลาอาศัยอยู่ในน้ำ ใช่หรือไม่", true],
      ["ตา ใช้สำหรับพูด ใช่หรือไม่", false],
      ["เท้า ใช้สำหรับเดิน ใช่หรือไม่", true],
      ["ช้อนใช้สำหรับตักข้าว ใช่หรือไม่", true],
      ["ผ้าเช็ดตัวใช้สำหรับดื่นน้ำ ใช่หรือไม่", false],
      ["ตู้เย็นใช้สำหรับอุ่นอาหารให้ร้อน ใช่หรือไม่", false],
      ["เราใช้มีดตักข้าว ใช่หรือไม่", false],
      ["พระอาทิตย์ขึ้นทางทิศตะวันตก ใช่หรือไม่", false],
      ["เมื่อฝนตกเราต้องกางร่ม ใช่หรือไม่", true],
      ["เดือนพฤษภาคมมาก่อนเดือนมีนาคม ใช่หรือไม่", false],
    ],
  },
  {
    title: "Comprehension - Hard - Set 3",
    questions: [
      ["นกบินได้ ใช่หรือไม่", true],
      ["จมูก ใช้สำหรับดมกลิ่นและหายใจ ใช่หรือไม่", true],
      ["ปาก ใช้สำหรับมองเห็น ใช่หรือไม่", false],
      ["หมอน ใช้สำหรับจัดแต่งทรงผม ใช่หรือไม่", false],
      ["สบู่ใช้สำหรับทำความสะอาดร่างกาย ใช่หรือไม่", true],
      ["กรรไกรใช้สำหรับตัดกระดาษ ใช่หรือไม่", true],
      ["เราใช้หวีตัดผม ใช่หรือไม่", false],
      ["น้ำเน่าเสียเกิดจากการทิ้งขยะลงแม่น้ำ ใช่หรือไม่", true],
      ["คุณกินส้มโดยไม่ปลอกเปลือก ใช่หรือไม่", null],
      ["อากาศร้อนมากในช่วงเดือนธันวาคม ใช่หรือไม่", false],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Comprehension",
    difficultyLevel: 3,
    questions: questions.map(([questionText, correctAnswer]) =>
      makeComprehensionQuestion(3, {
        customCondition: null,
        correctAnswer,
        questionText,
        questionVoiceUrl: "",
      }),
    ),
  }),
);
