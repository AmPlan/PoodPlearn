"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
	ArrowRight,
	BadgeCheck,
	Eye,
	EyeOff,
	Heart,
	LoaderCircle,
	LockKeyhole,
	MessageCircleHeart,
	Stethoscope,
} from "lucide-react";
import { saveAuthSession } from "../services/authSession";
import {
	loginPatient,
	PATIENT_CODE_PATTERN,
	startTherapistGoogleLogin,
} from "../services/loginPageService";

export function LoginForm() {
	const router = useRouter();
	const codeId = useId();
	const passwordId = useId();
	const codeInput = useRef<HTMLInputElement>(null);
	const passwordInput = useRef<HTMLInputElement>(null);
	const patientPending = useRef(false);
	const googlePending = useRef(false);
	const [code, setCode] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [patientError, setPatientError] = useState("");
	const [patientErrorField, setPatientErrorField] = useState<
		"code" | "password" | "credentials" | null
	>(null);
	const [googleError, setGoogleError] = useState("");
	const [patientLoading, setPatientLoading] = useState(false);
	const [googleLoading, setGoogleLoading] = useState(false);

	async function handlePatientLogin(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (patientPending.current) return;
		const normalized = code.trim().toUpperCase();
		if (!normalized) {
			setPatientError("กรุณากรอกรหัสผู้ป่วย");
			setPatientErrorField("code");
			codeInput.current?.focus();
			return;
		}
		if (!PATIENT_CODE_PATTERN.test(normalized)) {
			setPatientError(
				"กรอกรหัส HN ตามด้วยตัวเลข 6 หลัก เช่น HN123456",
			);
			setPatientErrorField("code");
			codeInput.current?.focus();
			return;
		}
		if (!password) {
			setPatientError("กรุณากรอกรหัสผ่าน");
			setPatientErrorField("password");
			passwordInput.current?.focus();
			return;
		}
		patientPending.current = true;
		setPatientLoading(true);
		setPatientError("");
		setPatientErrorField(null);
		try {
			const result = await loginPatient(normalized, password);
			if (!result.success) {
				setPatientError(result.errorMessage);
				setPatientErrorField("credentials");
				return;
			}
			saveAuthSession(result.user);
			router.push(result.redirectPath);
		} catch {
			setPatientError("เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง");
			setPatientErrorField("credentials");
		} finally {
			patientPending.current = false;
			setPatientLoading(false);
		}
	}

	async function handleGoogleLogin() {
		if (googlePending.current) return;
		googlePending.current = true;
		setGoogleLoading(true);
		setGoogleError("");
		try {
			const authorizationUrl = await startTherapistGoogleLogin();
			window.location.assign(authorizationUrl);
		} catch (error) {
			setGoogleError(
				(error instanceof Error && error.message.startsWith("ระบบ")) ||
					(error instanceof Error && error.message.startsWith("เข้าสู่ระบบ"))
					? error.message
					: "เชื่อมต่อ Google ไม่ได้ กรุณาลองอีกครั้งในภายหลัง",
			);
			googlePending.current = false;
			setGoogleLoading(false);
		}
	}

	return (
		<main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#eff8f5] px-4 py-10 text-[#173d3f] sm:px-8 sm:py-14">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -left-32 -top-40 -z-10 h-96 w-96 rounded-full bg-[#d5f1e9] blur-3xl"
			/>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -bottom-48 -right-36 -z-10 h-[30rem] w-[30rem] rounded-full bg-[#dcefeb] blur-3xl"
			/>
			<div className="w-full max-w-5xl">
				<header className="mb-9 text-center sm:mb-11">
					<div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#d9f1e9] text-[#118a82] shadow-sm ring-1 ring-[#c6e8df]">
						<MessageCircleHeart
							aria-hidden="true"
							className="h-9 w-9"
							strokeWidth={2.2}
						/>
					</div>
					<h1 className="text-4xl font-extrabold tracking-tight text-[#118a82] sm:text-5xl">
						พูดเพลิน
					</h1>
					<p className="mt-2 text-lg text-[#496963] sm:text-xl">
						ฝึกพูด • เติบโตไปด้วยกัน
					</p>
				</header>
				<div className="grid w-full gap-6 lg:grid-cols-2">
					<section
						aria-labelledby="patient-title"
						className="rounded-[1.75rem] border border-[#d6e9e3] bg-white p-6 shadow-[0_16px_50px_-28px_rgba(27,89,77,0.28)] sm:p-8 lg:p-9"
					>
						<div className="mb-7 flex items-center gap-4">
							<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#e2f6ef] text-[#118a82]">
								<Heart aria-hidden="true" className="h-7 w-7" />
							</div>
							<div>
								<h2 id="patient-title" className="text-3xl font-bold tracking-tight">
									ผู้ฝึกพูด
								</h2>
							</div>
						</div>
						<form
							onSubmit={handlePatientLogin}
							noValidate
							aria-busy={patientLoading}
							className="space-y-4"
						>
							<label
								htmlFor={codeId}
								className="block text-xl font-semibold text-[#31534e]"
							>
								รหัสผู้ป่วย
							</label>
							<div
								className={`flex h-16 items-center gap-3 rounded-2xl border-2 bg-[#fbfdfc] px-5 transition focus-within:ring-4 focus-within:ring-[#118a82]/10 ${patientErrorField === "code" || patientErrorField === "credentials" ? "border-red-400" : "border-[#cfe2dc] focus-within:border-[#118a82]"}`}
							>
								<LockKeyhole
									aria-hidden="true"
									className="h-6 w-6 shrink-0 text-[#587a73]"
								/>
								<input
									ref={codeInput}
									id={codeId}
									name="patientCode"
									value={code}
									onChange={(event) => {
										setCode(event.target.value.toUpperCase());
										setPatientError("");
										setPatientErrorField(null);
									}}
									disabled={patientLoading}
									type="text"
									autoComplete="username"
									autoCapitalize="characters"
									spellCheck={false}
									placeholder="เช่น HN123456"
									aria-invalid={
										patientErrorField === "code" ||
										patientErrorField === "credentials"
									}
									aria-describedby={
										patientErrorField === "code" ||
											patientErrorField === "credentials"
											? `${codeId}-error`
											: undefined
									}
									className="h-full w-full min-w-0 bg-transparent text-xl font-semibold tracking-wide outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-[#718c86] disabled:opacity-60"
								/>
							</div>
							<label
								htmlFor={passwordId}
								className="block text-xl font-semibold text-[#31534e]"
							>
								รหัสผ่าน
							</label>
							<div
								className={`flex h-16 items-center gap-3 rounded-2xl border-2 bg-[#fbfdfc] px-5 transition focus-within:ring-4 focus-within:ring-[#118a82]/10 ${patientErrorField === "password" || patientErrorField === "credentials" ? "border-red-400" : "border-[#cfe2dc] focus-within:border-[#118a82]"}`}
							>
								<LockKeyhole
									aria-hidden="true"
									className="h-6 w-6 shrink-0 text-[#587a73]"
								/>
								<input
									ref={passwordInput}
									id={passwordId}
									name="password"
									value={password}
									onChange={(event) => {
										setPassword(event.target.value);
										setPatientError("");
										setPatientErrorField(null);
									}}
									disabled={patientLoading}
									type={showPassword ? "text" : "password"}
									autoComplete="current-password"
									spellCheck={false}
									aria-invalid={
										patientErrorField === "password" ||
										patientErrorField === "credentials"
									}
									aria-describedby={
										patientErrorField === "password" ||
											patientErrorField === "credentials"
											? `${passwordId}-error`
											: undefined
									}
									className="h-full w-full min-w-0 bg-transparent text-xl font-semibold tracking-wide outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-[#718c86] disabled:opacity-60"
								/>
								<button
									type="button"
									onClick={() => setShowPassword((visible) => !visible)}
									aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
									aria-pressed={showPassword}
									className="inline-flex min-h-12 shrink-0 items-center justify-center gap-1 rounded-xl px-2 text-base font-semibold text-[#118a82] hover:bg-[#e8f5f1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#118a82]"
								>
									{showPassword ? (
										<EyeOff aria-hidden="true" className="h-5 w-5" />
									) : (
										<Eye aria-hidden="true" className="h-5 w-5" />
									)}
									<span>{showPassword ? "ซ่อน" : "แสดง"}</span>
								</button>
							</div>
							<div aria-live="polite" aria-atomic="true">
								{patientError && (
									<p
										id={`${patientErrorField === "password" ? passwordId : codeId}-error`}
										role="alert"
										className="rounded-xl bg-red-50 p-4 text-lg text-red-800"
									>
										{patientError}
									</p>
								)}
							</div>
							<button
								type="submit"
								disabled={patientLoading}
								className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[#118a82] px-6 text-xl font-bold text-white shadow-[0_8px_18px_-8px_rgba(17,138,130,0.65)] transition hover:bg-[#0c706a] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#118a82] disabled:opacity-60"
							>
								{patientLoading ? (
									<LoaderCircle
										aria-hidden="true"
										className="h-6 w-6 animate-spin"
									/>
								) : (
									<ArrowRight aria-hidden="true" className="h-6 w-6" />
								)}
								{patientLoading ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
							</button>
						</form>
					</section>
					<section
						aria-labelledby="therapist-title"
						className="flex flex-col rounded-[1.75rem] border border-[#d0e7e0] bg-[#f7fcfa] p-6 shadow-[0_16px_50px_-28px_rgba(27,89,77,0.22)] sm:p-8 lg:p-9"
					>
						<div className="mb-7 flex items-center gap-4">
							<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#dcefeb] text-[#118a82]">
								<Stethoscope aria-hidden="true" className="h-7 w-7" />
							</div>
							<div>
								<h2 id="therapist-title" className="text-3xl font-bold tracking-tight">
									นักแก้ไขการพูด
								</h2>
							</div>
						</div>
						<div
							className="flex flex-1 flex-col"
							aria-busy={googleLoading}
						>
							<p className="mb-5 text-lg leading-relaxed text-[#496963]">
								เข้าสู่ระบบด้วยบัญชี Google ที่ลงทะเบียนไว้
							</p>
							<ul className="mb-5 space-y-3 rounded-2xl bg-[#e4f4ef] p-4 sm:p-5">
								<li className="flex items-start gap-3 text-lg leading-snug text-[#31534e]">
									<BadgeCheck
										aria-hidden="true"
										className="mt-0.5 h-6 w-6 shrink-0 text-[#118a82]"
									/>
									<span>ติดตามผลการฝึกพูด</span>
								</li>
								<li className="flex items-start gap-3 text-lg leading-snug text-[#31534e]">
									<BadgeCheck
										aria-hidden="true"
										className="mt-0.5 h-6 w-6 shrink-0 text-[#118a82]"
									/>
									<span>วางแผนแบบฝึกให้ผู้ฝึกพูด</span>
								</li>
							</ul>
							<div className="mt-auto pt-5">
								<div className="mb-4 flex items-center gap-3 text-base text-[#718c86]">
									<span aria-hidden="true" className="h-px flex-1 bg-[#d7e8e2]" />
									<span>ดำเนินการต่อด้วย</span>
									<span aria-hidden="true" className="h-px flex-1 bg-[#d7e8e2]" />
								</div>
								<button
									type="button"
									aria-label="เข้าสู่ระบบด้วย Google"
									onClick={handleGoogleLogin}
									disabled={googleLoading}
									className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 border-[#c7ddd6] bg-white px-5 text-xl font-bold text-[#264641] shadow-sm transition hover:border-[#118a82] hover:bg-[#fbfefd] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#118a82] disabled:opacity-60"
								>
									{googleLoading ? (
										<LoaderCircle
											aria-hidden="true"
											className="h-6 w-6 animate-spin"
										/>
									) : (
										<svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 48 48">
											<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.62 5.91c4.45-4.11 7.16-10.16 7.16-17.56Z" />
											<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.62-5.91c-2.12 1.42-4.84 2.26-8.28 2.26-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
											<path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.95 23.95 0 0 0 0 21.56l7.98-6.19Z" />
											<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
										</svg>
									)}
									{googleLoading ? "กำลังเข้า…" : "Google"}
								</button>
							</div>
							<div aria-live="polite" aria-atomic="true">
								{googleError && (
									<p
										role="alert"
										className="mt-4 rounded-xl bg-red-50 p-4 text-lg text-red-800"
									>
										{googleError}
									</p>
								)}
							</div>
						</div>
					</section>
				</div>
				{process.env.NODE_ENV === "development" && (
					<div className="mt-6 text-center">
						<Link
							href="/dev/preview"
							className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#118a82] transition hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#118a82]"
						>
							ดูตัวอย่าง (ไม่ใช้รหัส)
						</Link>
					</div>
				)}
			</div>
		</main>
	);
}
