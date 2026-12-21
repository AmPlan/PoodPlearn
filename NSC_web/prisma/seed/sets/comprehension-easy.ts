import { getNamingImageUrl, makeComprehensionImageQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type ImageItem = readonly [
  answer: string,
  assetGroup: "animals" | "equipments" | "foods",
  assetSet: number,
  imageName: string,
];

const sets: { title: string; items: readonly ImageItem[] }[] = [
  {
    title: "Comprehension - Easy",
    items: [
      ["หมา", "animals", 2, "dog.png"],
      ["ปลา", "animals", 3, "fish.png"],
      ["หมู", "animals", 3, "pig.png"],
      ["เสื้อ", "equipments", 2, "shirt.png"],
      ["ปากกา", "equipments", 1, "pen.png"],
      ["เก้าอี้", "equipments", 3, "chair.png"],
      ["หวี", "equipments", 3, "comb.png"],
      ["กล้วย", "foods", 1, "banana.png"],
      ["องุ่น", "foods", 3, "grape.png"],
      ["ไข่ต้ม", "foods", 3, "boiled_egg.png"],
    ],
  },
  {
    title: "Comprehension - Easy - Set 2",
    items: [
      ["แมว", "animals", 1, "cat.png"],
      ["ไก่", "animals", 3, "chicken.png"],
      ["วัว", "animals", 2, "cow.png"],
      ["โต๊ะ", "equipments", 3, "table.png"],
      ["กางเกง", "equipments", 1, "pant.png"],
      ["รถยนต์", "equipments", 1, "car.png"],
      ["แปรงสีฟัน", "equipments", 1, "toothbrush.png"],
      ["ส้ม", "foods", 1, "orange.png"],
      ["สับปะรด", "foods", 3, "pineapple.png"],
      ["ไอศกรีม", "foods", 1, "ice-cream.png"],
    ],
  },
  {
    title: "Comprehension - Easy - Set 3",
    items: [
      ["จระเข้", "animals", 2, "crocodile.png"],
      ["เป็ด", "animals", 1, "duck.png"],
      ["ช้าง", "animals", 1, "elephant.png"],
      ["แก้วน้ำ", "equipments", 3, "glass.png"],
      ["พัดลม", "equipments", 3, "fan.png"],
      ["รองเท้า", "equipments", 1, "shoes.png"],
      ["เตียง", "equipments", 2, "bed.png"],
      ["แอปเปิ้ล", "foods", 1, "apple.png"],
      ["มะละกอ", "foods", 1, "papaya.png"],
      ["น้ำส้ม", "foods", 3, "orange-juice.png"],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, items }) => {
  const imageUrls = items.map(([, assetGroup, assetSet, imageName]) =>
    getNamingImageUrl(assetGroup, assetSet, imageName),
  );

  return makeTrainingSet({
    title,
    categoryName: "Comprehension",
    difficultyLevel: 1,
    questions: items.map(([answer], index) =>
      makeComprehensionImageQuestion(1, {
        questionText: `ชี้รูป ${answer}`,
        questionVoiceUrl: "/training_sounds/Point_Image_Question.wav",
        correctImageUrl: imageUrls[index],
        wrongImageUrl1: imageUrls[(index + 1) % imageUrls.length],
        wrongImageUrl2: imageUrls[(index + 2) % imageUrls.length],
      }),
    ),
  });
});
