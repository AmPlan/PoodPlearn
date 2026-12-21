import { makeRepetitionQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

const sets = [
  {
    title: "Repetition - Medium",
    questions: [
      "แปรงสีฟัน",
      "มะละกอ",
      "วิทยุ",
      "กากบาท",
      "หนึ่งร้อยห้าสิบ",
      "ฉันสบายดี",
      "วันนี้วันเสาร์",
      "โทรศัพท์ดังแล้ว",
      "สี่เหลี่ยมจตุรัส",
      "เด็กๆไปเดินเล่น",
    ],
  },
  {
    title: "Repetition - Medium - Set 2",
    questions: [
      "สับปะรด",
      "จระเข้",
      "โทรทัศน์",
      "ไม้ขีดไฟ",
      "สองร้อยเจ็ดสิบ",
      "อากาศร้อนมาก",
      "ท้องฟ้ามืดแล้ว",
      "แม่กลับมาถึงบ้าน",
      "สี่สิบห้าเปอร์เซ็นต์",
      "น้ำในแก้วหมดแล้ว",
    ],
  },
  {
    title: "Repetition - Medium - Set 3",
    questions: [
      "ไอศกรีม",
      "รองเท้าแตะ",
      "โทรศัพท์",
      "หัวแม่มือ",
      "ร้อยแปดสิบสาม",
      "ผมกินข้าวแล้ว",
      "สุนัขเห่าดัง",
      "คุณหมอนัดตอนเช้า",
      "น้องสาวทำการบ้าน",
      "รถติดบนถนน",
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Repetition",
    difficultyLevel: 2,
    questions: questions.map((text) => makeRepetitionQuestion(2, { text, textVoiceUrl: "" })),
  }),
);
