import { loginWithAccessCode } from "./authService";
import type { LoginResult } from "../types/auth.types";

export const PATIENT_CODE_PATTERN = /^HN\d{6}$/;

export async function loginPatient(
  code: string,
  password: string,
): Promise<LoginResult> {
  try {
    const result = await loginWithAccessCode(
      code.trim().toUpperCase(),
      password,
    );
    if (result.success && result.role !== "patient") {
      return { success: false, errorMessage: "รหัสนี้ไม่ใช่รหัสคนไข้ กรุณาตรวจสอบกับนักแก้ไขการพูด" };
    }
    if (!result.success) {
      return {
        success: false,
        errorMessage:
          "รหัสผู้ฝึกพูดหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบแล้วลองอีกครั้ง",
      };
    }
    return { ...result, redirectPath: "/patient/home" };
  } catch {
    return { success: false, errorMessage: "เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้งในภายหลัง" };
  }
}

export async function startTherapistGoogleLogin(): Promise<string> {
  const response = await fetch("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: "google",
      callbackURL: "/therapist/dashboard",
      disableRedirect: true,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(response.status === 404 || response.status === 503
      ? "ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อม กรุณาติดต่อผู้ดูแลระบบ"
      : "เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองอีกครั้ง");
  }
  const data = (await response.json()) as { url?: unknown };
  if (typeof data.url !== "string") {
    throw new Error("ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อม กรุณาติดต่อผู้ดูแลระบบ");
  }
  const url = new URL(data.url);
  if (url.protocol !== "https:" || url.hostname !== "accounts.google.com") {
    throw new Error("ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อม กรุณาติดต่อผู้ดูแลระบบ");
  }
  return url.href;
}
