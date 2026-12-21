import { makeTrainingSet, makeWorkbookSpontaneousQuestion } from "../builders";
import type { SeedTrainingSet } from "../types";

const sets = [
  {
    title: "Spontaneous - Easy",
    questions: [
      "คุณชื่ออะไร",
      "คุณนามสกุลอะไร",
      "บ้านของคุณอยู่ที่จังหวัดอะไร",
      "คุณเป็นผู้หญิงหรือผู้ชาย",
      "คุณมีอาชีพอะไร",
      "คุณเกิดวันที่เท่าไหร่",
      "คุณเกิดเดือนอะไร",
      "คุณเกิดปีพ.ศ.อะไร",
      "หนึ่งสัปดาห์มีกี่วัน (เจ็ดวัน)",
      "หนึ่งปีมีกี่เดือน (สิบสองเดือน)",
    ],
  },
  {
    title: "Spontaneous - Easy - Set 2",
    questions: [
      "คุณชื่ออะไร",
      "คุณนามสกุลอะไร",
      "บ้านของคุณอยู่ที่จังหวัดอะไร",
      "คุณเป็นผู้ชายหรือผู้หญิง",
      "คุณมีอาชีพอะไร",
      "คุณเกิดวันที่เท่าไหร่",
      "คุณเกิดเดือนอะไร",
      "คุณเกิดปีพ.ศ.อะไร",
      "หนึ่งสัปดาห์มีกี่วัน (เจ็ดวัน)",
      "หนึ่งปีมีกี่เดือน (สิบสองเดือน)",
    ],
  },
  {
    title: "Spontaneous - Easy - Set 3",
    questions: [
      "คุณชื่ออะไร",
      "คุณนามสกุลอะไร",
      "บ้านของคุณอยู่ที่จังหวัดอะไร",
      "คุณเป็นเพศอะไร",
      "คุณมีอาชีพอะไร",
      "คุณเกิดวันที่เท่าไหร่",
      "คุณเกิดเดือนอะไร",
      "คุณเกิดปีพ.ศ.อะไร",
      "หนึ่งสัปดาห์มีกี่วัน (เจ็ดวัน)",
      "หนึ่งปีมีกี่เดือน (สิบสองเดือน)",
    ],
  },
];

function getCustomCondition(questionText: string): string | null {
  switch (questionText) {
    case "คุณชื่ออะไร":
      return "patientName";
    case "คุณนามสกุลอะไร":
      return "patientLastName";
    case "บ้านของคุณอยู่ที่จังหวัดอะไร":
      return "patientProvince";
    default:
      return null;
  }
}

export const trainingSets: SeedTrainingSet[] = sets.map(({ title, questions }) =>
  makeTrainingSet({
    title,
    categoryName: "Spontaneous",
    difficultyLevel: 1,
    questions: questions.map((source) =>
      makeWorkbookSpontaneousQuestion(source, 1, getCustomCondition(source)),
    ),
  }),
);
