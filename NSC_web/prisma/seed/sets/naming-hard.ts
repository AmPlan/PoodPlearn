import { makeNamingQuestion, makeTrainingSet } from "../builders";
import type { SeedTrainingSet } from "../types";

type NamingItem = readonly [assetSet: number, imageName: string, answer: string];

const sets: { title: string; items: readonly NamingItem[] }[] = [
  {
    title: "Food - Hard",
    items: [
      [1, "banana.png", "กล้วย"],
      [1, "lime.png", "มะนาว"],
      [1, "chicken-rice.png", "ข้าวมันไก่"],
      [1, "papaya.png", "มะละกอ"],
      [1, "tomato.png", "มะเขือเทศ"],
      [1, "fried-rice.png", "ข้าวผัด"],
      [1, "durian.png", "ทุเรียน"],
      [1, "corn.png", "ข้าวโพด"],
      [1, "ice-cream.png", "ไอศกรีม"],
      [1, "orange.png", "ส้ม"],
      [1, "strawberry.png", "สตรอว์เบอร์รี่"],
      [1, "omelette.png", "ไข่เจียว"],
      [1, "apple.png", "แอปเปิ้ล"],
      [1, "sausage.png", "ไส้กรอก"],
      [1, "noodle-soup.png", "ก๋วยเตี๋ยว"],
    ],
  },
  {
    title: "Food - Hard - Set 2",
    items: [
      [2, "mangosteen.png", "มังคุด"],
      [2, "rice.png", "ข้าว"],
      [2, "cake.png", "เค้ก"],
      [2, "watermelon.png", "แตงโม"],
      [2, "grilled-pork.png", "หมูปิ้ง"],
      [2, "papaya-salad.png", "ส้มตำ"],
      [2, "mango.png", "มะม่วง"],
      [2, "carrot.png", "แครอท"],
      [2, "clear-soup.png", "ต้มจืด"],
      [2, "rambutan.png", "เงาะ"],
      [2, "pad-thai.png", "ผัดไทย"],
      [2, "steamed-bun.png", "ซาลาเปา"],
      [2, "coconut.png", "มะพร้าว"],
      [2, "lychee.png", "ลิ้นจี่"],
      [2, "meatball.png", "ลูกชิ้น"],
    ],
  },
  {
    title: "Food - Hard - Set 3",
    items: [
      [3, "grape.png", "องุ่น"],
      [3, "fried_egg.png", "ไข่ดาว"],
      [3, "boiled_egg.png", "ไข่ต้ม"],
      [3, "longan.png", "ลำไย"],
      [3, "bread.png", "ขนมปัง"],
      [3, "orange-juice.png", "น้ำส้ม"],
      [3, "pineapple.png", "สับปะรด"],
      [3, "pizza.png", "พิซซ่า"],
      [3, "fried_chicken.png", "ไก่ทอด"],
      [3, "guava.png", "ฝรั่ง"],
      [3, "milk.png", "นม"],
      [3, "coffee.png", "กาแฟ"],
      [3, "rose-apple.png", "ชมพู่"],
      [3, "tea.png", "ชา"],
      [3, "chocolate.png", "ช็อกโกแลต"],
    ],
  },
];

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, items }) =>
  makeTrainingSet({
    title,
    categoryName: "Naming",
    difficultyLevel: 3,
    questions: items.map(([assetSet, imageName, answer]) =>
      makeNamingQuestion(3, "foods", assetSet, imageName, answer),
    ),
  }),
);
