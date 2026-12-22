"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { LoaderCircle, Mic, Square } from "lucide-react";
import { repetitionMic } from "./practiceStyles";

const waveformBars = ["h-4", "h-7", "h-10", "h-14", "h-10", "h-7", "h-4"];
export const repetitionPromptGridClass =
	"grid w-full flex-1 items-center gap-5 py-3 lg:grid-cols-2 lg:gap-8";

function SoundWave() {
	return (
		<div
			aria-hidden="true"
			className="flex shrink-0 items-center gap-1.5 sm:gap-2"
		>
			{waveformBars.map((height, index) => (
				<span
					key={`${height}-${index}`}
					className={`w-1.5 rounded-full bg-[#a3dfe2] sm:w-2 ${height}`}
				/>
			))}
		</div>
	);
}

export function RepetitionPromptLayout({
	prompt,
	headingRef,
	children,
}: {
	prompt: string;
	headingRef: RefObject<HTMLHeadingElement | null>;
	children: ReactNode;
}) {
	return (
		<div className={repetitionPromptGridClass}>
			<RepetitionPromptCard prompt={prompt} headingRef={headingRef} />
			<div
				role="group"
				aria-label="การตอบคำถาม"
				className="flex min-h-[220px] min-w-0 flex-col items-center justify-center px-2 py-4 sm:px-4 lg:min-h-[420px]"
			>
				{children}
			</div>
		</div>
	);
}

export function RepetitionPromptCard({
	prompt,
	headingRef,
}: {
	prompt: string;
	headingRef: RefObject<HTMLHeadingElement | null>;
}) {
	const headingId = useId();

	return (
		<section
			aria-labelledby={headingId}
			className="flex min-h-[220px] items-center justify-center rounded-[2rem] border border-[#dcefe9] bg-white/95 p-6 shadow-[0_12px_36px_#13554a0c] sm:p-8 lg:min-h-[420px] lg:p-10"
		>
			<h1
				ref={headingRef}
				id={headingId}
				tabIndex={-1}
				className="w-full break-words text-center text-5xl font-bold leading-tight text-[#173d3f] outline-none sm:text-6xl lg:text-7xl"
			>
				{prompt}
			</h1>
		</section>
	);
}

export function RepetitionMicrophone({
	label,
	disabled,
	busy,
	recording,
	onClick,
}: {
	label: string;
	disabled: boolean;
	busy: boolean;
	recording: boolean;
	onClick: () => void;
}) {
	return (
		<>
			<div className="flex w-full items-center justify-center gap-2 sm:gap-4">
				<SoundWave />
				<button
					type="button"
					disabled={disabled}
					aria-label={label}
					aria-pressed={recording}
					onClick={onClick}
					className={`${repetitionMic} ${recording ? "bg-[linear-gradient(150deg,#6fbed1,#286e8d)]" : "bg-[linear-gradient(150deg,#5acdb4,#168a7b_75%)]"}`}
				>
					{busy ? (
						<LoaderCircle
							aria-hidden="true"
							className="h-20 w-20 animate-spin sm:h-24 sm:w-24 lg:h-28 lg:w-28"
						/>
					) : recording ? (
						<Square
							aria-hidden="true"
							className="h-20 w-20 sm:h-24 sm:w-24 lg:h-28 lg:w-28"
							fill="currentColor"
						/>
					) : (
						<Mic
							aria-hidden="true"
							className="h-20 w-20 sm:h-24 sm:w-24 lg:h-28 lg:w-28"
							strokeWidth={1.7}
						/>
					)}
				</button>
				<SoundWave />
			</div>
			<p role="status" className="text-center text-2xl font-semibold text-[#31786e] sm:text-3xl">
				{label}
			</p>
		</>
	);
}
