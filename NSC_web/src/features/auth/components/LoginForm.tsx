"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
	ArrowRight,
	Heart,
	LoaderCircle,
	LockKeyhole,
	MessageCircleHeart,
	Stethoscope,
} from "lucide-react";
import { createAuthClient } from "better-auth/client";
import { loginWithCredentials } from "../services/authService";
import { saveAuthSession } from "../services/authSession";

const authClient = createAuthClient();

export function LoginForm() {
	const router = useRouter();
	const codeId = useId();
	const passwordId = useId();
	const [accessCode, setAccessCode] = useState("");
	const [password, setPassword] = useState("");
	const [credentialsError, setCredentialsError] = useState("");
	const [googleError, setGoogleError] = useState("");
	const [credentialsLoading, setCredentialsLoading] = useState(false);
	const [googleLoading, setGoogleLoading] = useState(false);

	const submitButtonLabel = accessCode.trim().toUpperCase().startsWith("P-")
		? "เริ่มฝึก"
		: "เข้าสู่ระบบ";

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (credentialsLoading) return;
		setCredentialsError("");
		setCredentialsLoading(true);

		try {
			const formData = new FormData(event.currentTarget);
			const submittedAccessCode = String(
				formData.get("accessCode") ?? accessCode,
			);
			const submittedPassword = String(formData.get("password") ?? password);
			const result = await loginWithCredentials(
				submittedAccessCode,
				submittedPassword,
			);

			if (!result.success) {
				setCredentialsError(result.errorMessage);
				return;
			}

			saveAuthSession(result.user);
			router.push(result.redirectPath);
		} catch {
			setCredentialsError("เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง");
		} finally {
			setCredentialsLoading(false);
		}
	}

	async function handleGoogleLogin() {
		if (googleLoading) return;
		setGoogleError("");
		setGoogleLoading(true);

		try {
			const result = await authClient.signIn.social({
				provider: "google",
				callbackURL: "/therapist/dashboard",
			});

			if (result.error) {
				setGoogleError(
					result.error.message ?? "ไม่สามารถเข้าสู่ระบบด้วย Google ได้",
				);
				setGoogleLoading(false);
			}
		} catch (error) {
			console.error("Failed to start Google login:", error);
			setGoogleError("ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง");
			setGoogleLoading(false);
		}
	}

	const describedBy = `${codeId}-hint${credentialsError ? ` ${codeId}-error` : ""}`;

	return (
		<main className="flex min-h-dvh flex-col items-center justify-center bg-[#edf9f6] px-4 py-7 text-[#173d3f] sm:px-8">
			<header className="mb-7 flex items-center justify-center gap-3 text-[#118a82]">
				<MessageCircleHeart
					aria-hidden="true"
					className="h-14 w-14 sm:h-16 sm:w-16"
				/>
				<h1 className="text-4xl font-extrabold sm:text-5xl">พูดเพลิน</h1>
			</header>
			<div className="grid w-full max-w-4xl gap-5 md:grid-cols-2">
				<section
					aria-labelledby="patient-title"
					className="rounded-3xl border border-[#b9ded8] bg-white p-6 shadow-sm sm:p-9"
				>
					<Heart
						aria-hidden="true"
						className="mx-auto mb-4 h-20 w-20 rounded-2xl bg-[#e2f6ef] p-4 text-[#118a82]"
					/>
					<h2 id="patient-title" className="text-center text-3xl font-bold">
						ผู้ใช้งาน
					</h2>
					<form
						onSubmit={handleSubmit}
						noValidate
						aria-busy={credentialsLoading}
						className="mt-7"
					>
						<label
							htmlFor={codeId}
							className="mb-3 block text-xl font-semibold"
						>
							รหัสผู้ใช้งาน
						</label>
						<div
							className={`flex h-18 items-center gap-3 rounded-2xl border-2 bg-[#fcfefd] px-4 focus-within:ring-4 focus-within:ring-[#118a82]/20 ${credentialsError ? "border-red-400" : "border-[#b6d9d2] focus-within:border-[#118a82]"}`}
						>
							<LockKeyhole
								aria-hidden="true"
								className="h-7 w-7 shrink-0 text-[#6a8c86]"
							/>
							<input
								id={codeId}
								name="accessCode"
								value={accessCode}
								onChange={(event) => {
									setAccessCode(event.target.value);
									setCredentialsError("");
								}}
								disabled={credentialsLoading}
								type="text"
								inputMode="text"
								autoComplete="username"
								autoCapitalize="characters"
								spellCheck={false}
								placeholder="เช่น HN000001"
								aria-invalid={Boolean(credentialsError)}
								aria-describedby={describedBy}
								className="h-full w-full min-w-0 bg-transparent text-3xl font-bold uppercase tracking-wider outline-none placeholder:text-[#91a5a0] disabled:opacity-60"
							/>
						</div>

						<label
							htmlFor={passwordId}
							className="mb-3 mt-6 block text-xl font-semibold"
						>
							รหัสผ่าน
						</label>
						<div
							className={`flex h-18 items-center gap-3 rounded-2xl border-2 bg-[#fcfefd] px-4 focus-within:ring-4 focus-within:ring-[#118a82]/20 ${credentialsError ? "border-red-400" : "border-[#b6d9d2] focus-within:border-[#118a82]"}`}
						>
							<LockKeyhole
								aria-hidden="true"
								className="h-7 w-7 shrink-0 text-[#6a8c86]"
							/>
							<input
								id={passwordId}
								name="password"
								value={password}
								onChange={(event) => {
									setPassword(event.target.value);
									setCredentialsError("");
								}}
								disabled={credentialsLoading}
								type="password"
								autoComplete="current-password"
								placeholder="กรอกรหัสผ่าน"
								aria-invalid={Boolean(credentialsError)}
								aria-describedby={
									credentialsError ? `${codeId}-error` : undefined
								}
								className="h-full w-full min-w-0 bg-transparent text-3xl font-bold tracking-wider outline-none placeholder:text-[#91a5a0] disabled:opacity-60"
							/>
						</div>

						<div aria-live="polite" aria-atomic="true">
							{credentialsError && (
								<p
									id={`${codeId}-error`}
									role="alert"
									className="mt-4 rounded-xl bg-red-50 p-4 text-lg text-red-800"
								>
									{credentialsError}
								</p>
							)}
						</div>
						<button
							type="submit"
							disabled={credentialsLoading || googleLoading}
							className="mt-6 flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-[#118a82] px-5 text-2xl font-bold text-white transition hover:bg-[#0c706a] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#118a82] disabled:opacity-60"
						>
							{credentialsLoading ? (
								<LoaderCircle
									aria-hidden="true"
									className="h-9 w-9 animate-spin"
								/>
							) : (
								<ArrowRight aria-hidden="true" className="h-9 w-9" />
							)}
							{credentialsLoading ? "กำลังเข้า…" : submitButtonLabel}
						</button>
					</form>
				</section>
				<section
					aria-labelledby="therapist-title"
					className="flex flex-col rounded-3xl border border-[#b9ded8] bg-[#f4fcfa] p-6 shadow-sm sm:p-9"
				>
					<Stethoscope
						aria-hidden="true"
						className="mx-auto mb-4 h-20 w-20 rounded-2xl bg-[#dcefeb] p-4 text-[#118a82]"
					/>
					<h2 id="therapist-title" className="text-center text-3xl font-bold">
						นักแก้ไขการพูด
					</h2>
					<div
						className="flex flex-1 flex-col justify-center pt-7"
						aria-busy={googleLoading}
					>
						<button
							type="button"
							aria-label="เข้าสู่ระบบด้วย Google"
							onClick={handleGoogleLogin}
							disabled={googleLoading || credentialsLoading}
							className="flex min-h-20 w-full items-center justify-center gap-4 rounded-2xl border-2 border-[#9fc8bf] bg-white px-5 text-2xl font-bold transition hover:border-[#118a82] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#118a82] disabled:opacity-60"
						>
							{googleLoading ? (
								<LoaderCircle
									aria-hidden="true"
									className="h-9 w-9 animate-spin"
								/>
							) : (
								<svg aria-hidden="true" className="h-9 w-9" viewBox="0 0 24 24">
									<path fill="#4285F4" d="M21.35 12.23c0-.79-.07-1.55-.22-2.27H12v4.3h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.7 2.91-4.2 2.91-7.42Z" />
									<path fill="#34A853" d="M12 21.5c2.63 0 4.84-.87 6.45-2.35l-3.14-2.45c-.87.58-1.98.93-3.31.93-2.54 0-4.69-1.72-5.46-4.03H3.29v2.53A9.74 9.74 0 0 0 12 21.5Z" />
									<path fill="#FBBC05" d="M6.54 13.6A5.86 5.86 0 0 1 6.23 12c0-.56.11-1.1.31-1.6V7.87H3.29A9.75 9.75 0 0 0 2.25 12c0 1.57.38 3.05 1.04 4.13l3.25-2.53Z" />
									<path fill="#EA4335" d="M12 6.37c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.84 3.46 14.63 2.5 12 2.5a9.74 9.74 0 0 0-8.71 5.37l3.25 2.53C7.31 8.09 9.46 6.37 12 6.37Z" />
								</svg>
							)}
							{googleLoading ? "กำลังเข้า…" : "Google"}
						</button>
						<p className="mt-3 text-center text-base text-[#526a66]">
							เจ้าหน้าที่หรือนักแก้ไขการพูดเท่านั้น
						</p>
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
		</main>
	);
}