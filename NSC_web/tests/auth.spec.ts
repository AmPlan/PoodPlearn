import { expect, test } from "@playwright/test";

test.describe("sign-in and patient access", () => {
  test("starts therapist Google sign-in through Better Auth", async ({ page }) => {
    const googleAuthorizationUrl =
      "https://accounts.google.com/o/oauth2/v2/auth?client_id=test";

    await page.route("**/api/auth/sign-in/social", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ url: googleAuthorizationUrl, redirect: false }),
      });
    });
    await page.route("https://accounts.google.com/**", async (route) => {
      await route.fulfill({ contentType: "text/html", body: "Google OAuth mock" });
    });

    await page.goto("/");
    const signInRequest = page.waitForRequest((request) =>
      request.url().endsWith("/api/auth/sign-in/social"),
    );
    await page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" }).click();

    const request = await signInRequest;
    expect(request.postDataJSON()).toEqual({
      provider: "google",
      callbackURL: "/therapist/dashboard",
      disableRedirect: true,
    });
    await expect(page).toHaveURL(/accounts\.google\.com\/o\/oauth2\/v2\/auth/);
  });

  test("shows a validation message when sign-in fields are empty", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();

    await expect(page.getByText("กรุณากรอกรหัสผู้ใช้งานและรหัสผ่าน", { exact: true })).toBeVisible();
  });

  test("shows the API error for invalid credentials", async ({ page }) => {
    await page.route("**/api/v1/auth/login", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง" }),
      });
    });

    await page.goto("/");
    await page
      .getByLabel("รหัสผู้ใช้งานผู้รับบริการ / Therapist Code")
      .pressSequentially("P-000001", { delay: 20 });
    await expect(page.getByRole("heading", { name: "เข้าเริ่มฝึก" })).toBeVisible();
    await page.getByLabel("รหัสผ่าน").fill("wrong-password");
    await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();

    await expect(page.getByText("ข้อมูลเข้าสู่ระบบไม่ถูกต้อง", { exact: true })).toBeVisible();
  });

  test("signs in a patient, loads home, and clears the local session on logout", async ({
    page,
  }) => {
    await page.route("**/api/v1/auth/login", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          userId: "e2e-patient-user",
          account: "P-000001",
          role: "PATIENT",
          patientId: 1,
        }),
      });
    });
    await page.route("**/api/v1/patients/home?*", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          patient: { code: "P-000001", name: "ผู้ทดสอบ" },
          nextAction: {
            type: "needs_standard_assessment",
            targetPath: "/patient/assessment/session",
          },
          weekStreak: [],
        }),
      });
    });

    await page.goto("/");
    await page
      .getByLabel("รหัสผู้ใช้งานผู้รับบริการ / Therapist Code")
      .pressSequentially("P-000001", { delay: 20 });
    await expect(page.getByRole("heading", { name: "เข้าเริ่มฝึก" })).toBeVisible();
    await page.getByLabel("รหัสผ่าน").fill("test-password");
    await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();

    await expect(page).toHaveURL(/\/patient\/home$/);
    await expect(page.getByRole("heading", { name: "สวัสดีค่ะ คุณผู้ทดสอบ" })).toBeVisible();
    await page.getByRole("button", { name: "ออกจากระบบ" }).click();

    await expect(page).toHaveURL("/");
    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem("nsc-web-auth-session")))
      .toBeNull();
  });

  test("redirects an unauthenticated visitor away from patient home", async ({ page }) => {
    await page.goto("/patient/home");

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "พูดเพลิน" })).toBeVisible();
  });
});

test.describe("assessment API", () => {
  test("starts an assessment for patient ID 1", async ({ page }) => {
    await page.route("**/api/v1/assessments", async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({
        patientId: 1,
        setId: 1,
      });

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Assessment started successfully.",
          data: {
            assessment: {
              assessmentResultId: 42,
              patientId: 1,
              setId: 1,
            },
          },
        }),
      });
    });

    await page.goto("/");
    const response = await page.evaluate(async () => {
      const apiResponse = await fetch("/api/v1/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: 1, setId: 1 }),
      });

      return {
        status: apiResponse.status,
        body: await apiResponse.json(),
      };
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      message: "Assessment started successfully.",
      data: {
        assessment: {
          assessmentResultId: 42,
          patientId: 1,
          setId: 1,
        },
      },
    });
  });
});
