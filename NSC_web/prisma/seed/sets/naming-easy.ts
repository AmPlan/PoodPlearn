import { makeNamingQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type NamingItem = readonly [assetSet: number, imageName: string, answer: string];

const sets: { title: string; items: readonly NamingItem[] }[] = [
  {
    title: "Animals - Easy",
    items: [
      [2, "dog.png", "หมา"],
      [2, "bird.png", "นก"],
      [2, "cow.png", "วัว"],
      [2, "donkey.png", "ลา"],
      [2, "buffalo.png", "ควาย"],
      [2, "crocodile.png", "จระเข้"],
      [2, "rhinoceros.png", "แรด"],
      [2, "squid.png", "ปลาหมึก"],
      [2, "turtle.png", "เต่า"],
      [2, "snake.png", "งู"],
      [2, "bat.png", "ค้างคาว"],
      [2, "bee.png", "ผึ้ง"],
      [2, "mosquito.png", "ยุง"],
      [2, "housefly.png", "แมลงวัน"],
      [2, "spider.png", "แมงมุม"],
    ],
  },
  {
    title: "Animals - Easy - Set 2",
    items: [
      [1, "cat.png", "แมว"],
      [1, "duck.png", "เป็ด"],
      [1, "elephant.png", "ช้าง"],
      [1, "horse.png", "ม้า"],
      [1, "goat.png", "แพะ"],
      [1, "rabbit.png", "กระต่าย"],
      [1, "hippo.png", "ฮิปโป"],
      [1, "shark.png", "ฉลาม"],
      [1, "dolphin.png", "โลมา"],
      [1, "frog.png", "กบ"],
      [1, "crab.png", "ปู"],
      [1, "shellfish.png", "หอย"],
      [1, "peacock.png", "นกยูง"],
      [1, "ant.png", "มด"],
      [1, "butterfly.png", "ผีเสื้อ"],
    ],
  },
  {
    title: "Animals - Easy - Set 3",
    items: [
      [3, "fish.png", "ปลา"],
      [3, "chicken.png", "ไก่"],
      [3, "pig.png", "หมู"],
      [3, "monkey.png", "ลิง"],
      [3, "tiger.png", "เสือ"],
      [3, "bear.png", "หมี"],
      [3, "lion.png", "สิงโต"],
      [3, "giraffe.png", "ยีราฟ"],
      [3, "zebra.png", "ม้าลาย"],
      [3, "deer.png", "กวาง"],
      [3, "camel.png", "อูฐ"],
      [3, "sheep.png", "แกะ"],
      [3, "rat.png", "หนู"],
      [3, "squirrel.png", "กระรอก"],
      [3, "houseLizard.png", "จิ้งจก"],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, items }) =>
  makeTrainingSet({
    title,
    categoryName: "Naming",
    difficultyLevel: 1,
    questions: items.map(([assetSet, imageName, answer]) =>
      makeNamingQuestion(1, "animals", assetSet, imageName, answer),
    ),
  }),
);
