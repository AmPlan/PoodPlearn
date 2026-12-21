import { makeNamingQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type NamingItem = readonly [
  assetSet: number,
  imageName: string,
  answer: string,
  audioName?: string | null,
];

const sets: {
  title: string;
  items: readonly NamingItem[];
}[] = [
  {
    title: "Household Items - Medium",
    items: [
      [1, "toothbrush.png", "แปรงสีฟัน"],
      [1, "fork.png", "ส้อม"],
      [1, "pant.png", "กางเกง"],
      [1, "knife.png", "มีด"],
      [1, "shoes.png", "รองเท้า"],
      [1, "pen.png", "ปากกา"],
      [1, "socks.png", "ถุงเท้า"],
      [1, "frying_pan.png", "กระทะ"],
      [1, "bag.png", "กระเป๋า"],
      [1, "refrigerator.png", "ตู้เย็น"],
      [1, "umbrella.png", "ร่ม"],
      [1, "microwave.png", "ไมโครเวฟ"],
      [1, "toothpaste.png", "ยาสีฟัน"],
      [1, "kettle.png", "กาต้มน้ำ"],
      [1, "car.png", "รถยนต์"],
    ],
  },
  {
    title: "Household Items - Medium - Set 2",
    items: [
      [2, "bowl.png", "ถ้วย"],
      [2, "water-basin.png", "ขันน้ำ"],
      [2, "trash.png", "ถังขยะ"],
      [2, "shower.png", "ฝักบัว"],
      [2, "tissue.png", "กระดาษทิชชู่"],
      [2, "toilet.png", "ชักโครก"],
      [2, "bed.png", "เตียง"],
      [2, "glasses.png", "แว่นตา"],
      [2, "blanket.png", "ผ้าห่ม"],
      [2, "lamp.png", "โคมไฟ"],
      [2, "broom.png", "ไม้กวาด"],
      [2, "wardrobe.png", "ตู้เสื้อผ้า"],
      [2, "key.png", "กุญแจ"],
      [2, "shirt.png", "เสื้อ"],
      [3, "", "ผ้าเช็ดตัว", null],
    ],
  },
  {
    title: "Household Items - Medium - Set 3",
    items: [
      [3, "", "ผ้าเช็ดตัว", null],
      [3, "comb.png", "หวี"],
      [3, "soap.png", "สบู่"],
      [3, "mirror.png", "กระจก"],
      [3, "table.png", "โต๊ะ"],
      [3, "chair.png", "เก้าอี้"],
      [3, "pillow.png", "หมอน"],
      [3, "fan.png", "พัดลม"],
      [3, "television.png", "โทรทัศน์"],
      [3, "telephone.png", "โทรศัพท์"],
      [3, "watch.png", "นาฬิกา"],
      [3, "spoon.png", "ช้อน"],
      [3, "glass.png", "แก้วน้ำ"],
      [3, "plate.png", "จาน"],
      [3, "medicine.png", "ยา"],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, items }) =>
  makeTrainingSet({
    title,
    categoryName: "Naming",
    difficultyLevel: 2,
    questions: items.map(([assetSet, imageName, answer, audioName]) =>
      makeNamingQuestion(2, "equipments", assetSet, imageName, answer, audioName),
    ),
  }),
);
