import { expect, test } from "@playwright/test";
import { seedPatientSession } from "./helpers/auth";

test("shows the saved summary when the assessment is already completed", async ({
  page,
}) => {
  await seedPatientSession(page);

  await page.route("**/api/v1/assessments", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        data: { assessment: { assessmentResultId: 42, setId: 2 } },
      }),
    });
  });
  await page.route("**/api/v1/assessments/42/complete", async (route) => {
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "Assessment is already completed." }),
    });
  });
  await page.route("**/api/v1/assessments/latest**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        assessment: {
          assessmentResultId: 42,
          patientId: 1,
          setId: 2,
          endedAt: "2026-12-05T00:00:00.000Z",
          trainingSet: {
            setId: 2,
            title: "แบบทดสอบตัวอย่าง",
            isStandardAssessment: true,
          },
          assessmentCategoryResults: [
            {
              categoryId: 1,
              totalScore: 3,
              maxScore: 6,
              recommendedDifficultyId: 2,
              category: { categoryName: "Spontaneous" },
              recommendedDifficulty: {
                difficultyId: 2,
                difficultyLevel: 2,
                difficultyName: "ปานกลาง",
              },
            },
          ],
        },
      }),
    });
  });

  await page.goto("/patient/assessment/result");

  await expect(
    page.getByRole("heading", { name: "สำเร็จแล้วนะคะ!" }),
  ).toBeVisible();
  await expect(page.getByText("ผลการทดสอบได้รับการบันทึกแล้วค่ะ")).toBeVisible();
  await expect(page.getByText("บันทึกคะแนนแล้ว 3/6")).toBeVisible();
  await expect(
    page.getByText("Assessment is already completed."),
  ).toHaveCount(0);
});
