import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { seedPatientSession } from "./helpers/auth";

type VoiceScenario = {
  label: string;
  audioPath: string;
  isCorrect: boolean;
};

const voiceScenarios: VoiceScenario[] = [
  {
    label: "correct",
    audioPath: "animals/set1/cat.wav",
    isCorrect: true,
  },
  {
    label: "wrong",
    audioPath: "animals/set2/dog.wav",
    isCorrect: false,
  },
];

function randomize<T>(items: T[]) {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }

  return shuffled;
}

async function installRecordedVoice(page: Page, audioPath: string) {
  const audioFile = await readFile(
    resolve(
      process.cwd(),
      "public",
      "training_sounds",
      ...audioPath.split("/"),
    ),
  );

  await page.addInitScript(
    ({ audioBase64 }) => {
      const originalGetUserMedia =
        navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);

      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async (constraints: MediaStreamConstraints) => {
          if (!constraints.audio) {
            return originalGetUserMedia(constraints);
          }

          const audioContext = new AudioContext();
          const encodedAudio = atob(audioBase64);
          const audioBytes = new Uint8Array(encodedAudio.length);

          for (let index = 0; index < encodedAudio.length; index += 1) {
            audioBytes[index] = encodedAudio.charCodeAt(index);
          }

          const audioBuffer = await audioContext.decodeAudioData(
            audioBytes.buffer,
          );
          const source = audioContext.createBufferSource();
          const microphone = audioContext.createMediaStreamDestination();

          source.buffer = audioBuffer;
          source.loop = true;
          source.connect(microphone);
          source.start();

          return microphone.stream;
        },
      });
    },
    { audioBase64: audioFile.toString("base64") },
  );
}

async function recordVoiceAnswer(page: Page) {
  await page.getByRole("button", { name: "กดเพื่อพูดตอบ" }).first().click();
  await page
    .getByRole("button", { name: "กดอีกครั้งเพื่อหยุด" })
    .first()
    .click();
}

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Recorded microphone input in this spec uses Chromium Web Audio.",
);

for (const scenario of randomize(voiceScenarios)) {
  test(`submits a ${scenario.label} recorded voice in assessment`, async ({
    page,
  }) => {
    await seedPatientSession(page);
    await installRecordedVoice(page, scenario.audioPath);

    await page.route("**/api/v1/assessments", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          data: { assessment: { assessmentResultId: 42, setId: 2 } },
        }),
      });
    });
    await page.route("**/api/v1/training-sets/2", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          setId: 2,
          title: "แบบทดสอบเสียง",
          setQuestions: [
            {
              questionId: 11,
              orderIndex: 1,
              question: {
                questionId: 11,
                questionType: "NAMING",
                namingQuestions: [{ correctAnswer: "แมว" }],
              },
            },
          ],
        }),
      });
    });

    const savedAnswer = page.waitForRequest(
      (request) =>
        request.url().includes("/api/v1/assessments/42/items") &&
        request.method() === "POST",
    );
    await page.route("**/api/v1/assessments/42/items", async (route) => {
      const body = route.request().postDataBuffer();

      if (!body) {
        throw new Error("The recorded assessment answer did not contain a body.");
      }

      expect(body.byteLength).toBeGreaterThan(100);
      expect(body.toString("latin1")).toContain('name="voiceFile"');
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ data: { isCorrect: scenario.isCorrect } }),
      });
    });

    await page.goto("/patient/assessment/session");
    await expect(page.getByText("ภาพนี้คืออะไร")).toBeVisible();
    await recordVoiceAnswer(page);
    await savedAnswer;

    await expect(
      page.getByText(scenario.isCorrect ? "ถูกต้อง! เก่งมากเลย" : "ยังไม่ถูกต้อง"),
    ).toBeVisible();
  });

  test(`submits a ${scenario.label} recorded voice in a training session`, async ({
    page,
  }) => {
    await seedPatientSession(page);
    await installRecordedVoice(page, scenario.audioPath);

    await page.route("**/api/v1/sessions/12", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            sessionResult: {
              sessionId: 12,
              patientId: 1,
              sessionCategoryResult: {
                sessionCategoryId: 22,
                sessionId: 12,
                setId: 7,
                startedAt: "2026-01-01T00:00:00.000Z",
              },
            },
          },
        }),
      });
    });
    await page.route("**/api/v1/training-sets/7", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          setId: 7,
          title: "สัตว์ฝึก",
          setQuestions: [
            {
              questionId: 71,
              orderIndex: 1,
              question: {
                questionId: 71,
                questionType: "NAMING",
                namingQuestions: [{ correctAnswer: "แมว" }],
              },
            },
          ],
        }),
      });
    });

    const savedAnswer = page.waitForRequest(
      (request) =>
        request.url().includes("/api/v1/sessions/12/items") &&
        request.method() === "POST",
    );
    await page.route("**/api/v1/sessions/12/items", async (route) => {
      const body = route.request().postDataBuffer();

      if (!body) {
        throw new Error("The recorded session answer did not contain a body.");
      }

      expect(body.byteLength).toBeGreaterThan(100);
      expect(body.toString("latin1")).toContain('name="voiceFile"');
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          message: "คำตอบถูกบันทึกแล้ว",
          isCorrect: scenario.isCorrect,
          score: scenario.isCorrect ? 1 : 0,
          correctness: scenario.isCorrect ? 1 : 0,
        }),
      });
    });
    await page.route("**/api/v1/sessions/12/complete", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            sessionId: 12,
            patientId: 1,
            categories: [
              {
                sessionCategoryId: 22,
                sessionId: 12,
                setId: 7,
                totalScore: 1,
                averageResponseTime: 0,
                averageHintUsed: 0,
                startedAt: "2026-01-01T00:00:00.000Z",
                endedAt: "2026-01-01T00:01:00.000Z",
              },
            ],
          },
        }),
      });
    });

    await page.goto("/patient/training/naming/session/12");
    await expect(page.getByText("ภาพนี้คืออะไร")).toBeVisible();
    await recordVoiceAnswer(page);
    await savedAnswer;

    await expect(
      page.getByText(scenario.isCorrect ? "ถูกต้อง! เก่งมากเลย" : "ยังไม่ถูกต้อง"),
    ).toBeVisible();

    if (scenario.isCorrect) {
      await expect(page.getByRole("heading", { name: "ฝึกครบ 1 ข้อแล้ว" })).toBeVisible();
    } else {
      await expect(page.getByText("ภาพนี้คืออะไร")).toBeVisible();
      await expect(page.getByRole("button", { name: "กดเพื่อพูดตอบ" }).first()).toBeVisible();
    }
  });
}

test("completes a naming session after retrying a wrong recorded voice", async ({
  page,
}) => {
  await seedPatientSession(page);
  await installRecordedVoice(page, "animals/set1/cat.wav");

  await page.route("**/api/v1/sessions/12", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          sessionResult: {
            sessionId: 12,
            patientId: 1,
            sessionCategoryResult: {
              sessionCategoryId: 22,
              sessionId: 12,
              setId: 7,
              startedAt: "2026-01-01T00:00:00.000Z",
            },
          },
        },
      }),
    });
  });
  await page.route("**/api/v1/training-sets/7", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        setId: 7,
        title: "สัตว์ฝึก",
        setQuestions: [
          {
            questionId: 71,
            orderIndex: 1,
            question: {
              questionId: 71,
              questionType: "NAMING",
              namingQuestions: [{ correctAnswer: "แมว" }],
            },
          },
        ],
      }),
    });
  });

  let answerAttemptCount = 0;
  await page.route("**/api/v1/sessions/12/items", async (route) => {
    const body = route.request().postDataBuffer();

    if (!body) {
      throw new Error("The recorded session answer did not contain a body.");
    }

    expect(body.byteLength).toBeGreaterThan(100);
    expect(body.toString("latin1")).toContain('name="voiceFile"');

    answerAttemptCount += 1;
    const isCorrect = answerAttemptCount === 2;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: "คำตอบถูกบันทึกแล้ว",
        isCorrect,
        score: isCorrect ? 1 : 0,
        correctness: isCorrect ? 1 : 0,
      }),
    });
  });

  let completionCount = 0;
  await page.route("**/api/v1/sessions/12/complete", async (route) => {
    completionCount += 1;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          sessionId: 12,
          patientId: 1,
          categories: [
            {
              sessionCategoryId: 22,
              sessionId: 12,
              setId: 7,
              totalScore: 1,
              averageResponseTime: 0,
              averageHintUsed: 0,
              startedAt: "2026-01-01T00:00:00.000Z",
              endedAt: "2026-01-01T00:01:00.000Z",
            },
          ],
        },
      }),
    });
  });

  await page.goto("/patient/training/naming/session/12");
  await expect(page.getByText("ภาพนี้คืออะไร")).toBeVisible();

  await recordVoiceAnswer(page);
  await expect(page.getByText("ยังไม่ถูกต้อง")).toBeVisible();
  await page.getByRole("button", { name: "กดเพื่อพูดตอบ" }).first().waitFor();

  await recordVoiceAnswer(page);
  await expect(page.getByText("ถูกต้อง! เก่งมากเลย")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "ฝึกครบ 1 ข้อแล้ว" }),
  ).toBeVisible();
  await expect(page.getByText("ข้อที่บันทึก")).toBeVisible();
  await expect(page.getByText("ข้อที่ผ่าน")).toBeVisible();
  await expect(page.getByText("ข้อที่ข้าม")).toBeVisible();

  expect(answerAttemptCount).toBe(2);
  expect(completionCount).toBe(1);
});
