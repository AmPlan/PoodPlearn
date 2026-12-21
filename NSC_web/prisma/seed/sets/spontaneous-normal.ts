import { makeTrainingSet, makeWorkbookSpontaneousQuestion } from "../builders";
import type { SeedTrainingSet } from "../types";

const sets = [
  {
    title: "Spontaneous - Medium",
    questions: [
      "เกลือมีรส…(เค็ม)",
      "ใบไม้มีสี…(เขียว)",
      "แอปเปิ้ลเป็นผลไม้ที่มีสี…(แดง)",
      "พระอาทิตย์ขึ้นตอน…(เช้า)",
      "ดินสอใช้สำหรับ…(เขียน)",
      "นกบินอยู่บน…(ฟ้า)",
      "รถวิ่งอยู่บน…(ถนน)",
      "อยากดูละครต้องเปิด…(ทีวี)",
      "อยากรู้เวลาต้องดู…(นาฬิกา)",
      "เสื้อผ้ายับเราต้องใช้…(เตารีด)",
    ],
  },
  {
    title: "Spontaneous - Medium - Set 2",
    questions: [
      "น้ำตาลมีรส…(หวาน)",
      "กล้วยเป็นผลไม้ที่มีสี…(เหลือง)",
      "นมวัวมีสี…(ขาว)",
      "พระจันทร์ออกมาตอน…(กลางคืน)",
      "น้ำแข็งทำมาจาก…(น้ำ)",
      "ว่าวลอยอยู่บน…(ฟ้า)",
      "เรือแล่นอยู่ใน…(น้ำ)",
      "มืดแล้วต้องเปิด…(ไฟ)",
      "อยากรู้วันที่ต้องดู…(ปฏิทิน)",
      "ผมยุ่งเราต้องใช้…(หวี)",
    ],
  },
  {
    title: "Spontaneous - Medium - Set 3",
    questions: [
      "มะนาวมีรส…(เปรี้ยว)",
      "ส้มเป็นผลไม้ที่มีสี…(ส้ม)",
      "ปลาว่ายอยู่ใน…(น้ำ)",
      "ลูกบอลมีรูปร่าง…(กลม)",
      "ฝนตกทำให้พื้น…(เปียก)",
      "หนังสือใช้สำหรับ…(อ่าน)",
      "เครื่องบินอยู่บน…(ท้องฟ้า)",
      "เรานั่งอยู่บน…(เก้าอี้)",
      "เวลาแต่งตัวต้องส่อง…(กระจก)",
      "ตามองเห็นไม่ชัดต้องใส่…(แว่นตา)",
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Spontaneous",
    difficultyLevel: 2,
    questions: questions.map((source) => makeWorkbookSpontaneousQuestion(source, 2)),
  }),
);
