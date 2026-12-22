const trainingSound = (filename: string) => `/training_sounds/${filename}`;

const generatedPracticeAudio = (
	moduleName: "repetition" | "comprehension" | "spontaneous",
	missing: string[],
) =>
	Object.fromEntries(
		(["easy", "medium", "hard"] as const).flatMap((level) =>
			[1, 2, 3].flatMap((set) =>
				Array.from({ length: 10 }, (_, index) => index + 1).flatMap(
					(question) => {
						const filename = `${moduleName}-${level}-${set}-${question}.wav`;
						return missing.includes(filename)
							? []
							: [
									[
										`${moduleName}-${level}-${set}-${question}`,
										trainingSound(filename),
									],
								];
					},
				),
			),
		),
	) as Record<string, string>;

const repetitionQuestions = generatedPracticeAudio("repetition", [
	"repetition-easy-3-1.wav",
	"repetition-medium-3-3.wav",
	"repetition-medium-3-10.wav",
	"repetition-hard-2-6.wav",
	"repetition-hard-3-2.wav",
	"repetition-hard-3-10.wav",
]);

const spontaneousQuestions = generatedPracticeAudio("spontaneous", [
	"spontaneous-easy-1-1.wav",
	"spontaneous-easy-1-2.wav",
	"spontaneous-easy-1-3.wav",
	"spontaneous-easy-1-9.wav",
	"spontaneous-easy-2-1.wav",
	"spontaneous-easy-2-2.wav",
	"spontaneous-easy-2-3.wav",
	"spontaneous-easy-2-5.wav",
	"spontaneous-easy-2-6.wav",
	"spontaneous-easy-2-7.wav",
	"spontaneous-easy-2-8.wav",
	"spontaneous-easy-2-9.wav",
	"spontaneous-easy-2-10.wav",
	"spontaneous-easy-3-1.wav",
	"spontaneous-easy-3-2.wav",
	"spontaneous-easy-3-3.wav",
	"spontaneous-easy-3-5.wav",
	"spontaneous-easy-3-6.wav",
	"spontaneous-easy-3-7.wav",
	"spontaneous-easy-3-8.wav",
	"spontaneous-easy-3-9.wav",
	"spontaneous-easy-3-10.wav",
	"spontaneous-medium-1-1.wav",
	"spontaneous-hard-1-3.wav",
	"spontaneous-hard-3-7.wav",
]);

const comprehensionQuestions = generatedPracticeAudio("comprehension", [
	"comprehension-easy-1-6.wav",
	"comprehension-easy-1-8.wav",
	"comprehension-easy-2-1.wav",
	"comprehension-easy-3-5.wav",
	"comprehension-medium-1-1.wav",
	"comprehension-medium-1-2.wav",
	"comprehension-medium-1-3.wav",
	"comprehension-medium-1-4.wav",
	"comprehension-medium-1-5.wav",
	"comprehension-medium-2-1.wav",
	"comprehension-medium-2-2.wav",
	"comprehension-medium-2-3.wav",
	"comprehension-medium-2-4.wav",
	"comprehension-medium-2-5.wav",
	"comprehension-medium-3-1.wav",
	"comprehension-medium-3-2.wav",
	"comprehension-medium-3-3.wav",
	"comprehension-medium-3-4.wav",
	"comprehension-medium-3-5.wav",
	"comprehension-medium-3-6.wav",
	"comprehension-hard-1-1.wav",
	"comprehension-hard-2-10.wav",
	"comprehension-hard-3-9.wav",
	"comprehension-hard-3-10.wav",
]);

const assessmentQuestions = Object.fromEntries(
	Array.from({ length: 23 }, (_, index) => {
		const order = index + 1;
		return [
			`standard-ui-${order}`,
			trainingSound(`assessment-${String(order).padStart(2, "0")}.wav`),
		];
	}),
) as Record<string, string>;

const remainingQuestions = Object.fromEntries(
	Array.from({ length: 30 }, (_, index) => {
		const number = index + 1;
		return [String(number), trainingSound(`remaining-${String(number).padStart(2, "0")}.wav`)];
	}),
) as Record<string, string>;

const milestoneNames = [
	"almost",
	"great",
	"keep-going",
	"proud",
	"well-done",
	"wonderful",
] as const;

const milestones = Object.fromEntries(
	milestoneNames.flatMap((name) =>
		[5, 10, 15, 20, 25, 30].map((count) => [
			`${name}-${count}`,
			trainingSound(`milestone-${name}-${count}.wav`),
		]),
	),
) as Record<string, string>;

// Add only files explicitly supplied/confirmed by the owner. No synthesis or AI runtime.
export const patientAudioManifest = {
	namingPrompt: "/training_sounds/Naming_Question.wav",
	namingHints: {} as Record<string, string>,
	// Verified first syllables, supplied separately; never infer from the first letter.
	namingInitialSyllables: {} as Record<string, string>,
	namingAnswers: {
		"naming-medium-3-1":
			trainingSound("naming-answer-medium-3-1.wav"),
	} as Record<string, string>,
	assessmentQuestions,
	assessmentHints: {} as Record<string, string>,
	assessmentAnswers: {} as Record<string, string>,
	// Gemini prompt recordings for the separate 90-item Repetition catalog.
	repetitionQuestions,
	comprehensionQuestions,
	spontaneousQuestions,
	feedback: {
		correct: trainingSound("feedback-correct.wav"),
		received: trainingSound("feedback-received.wav"),
		wrong: trainingSound("feedback-wrong.wav"),
	},
	milestones,
	// Full reminder clips keyed by next question number, e.g. "8".
	// The owner supplies the actual recordings; never synthesize or guess a clip.
	remainingQuestions,
};

export function approvedPatientAudio(source?: string) {
	if (!source) return undefined;
	const approved = [
		patientAudioManifest.namingPrompt,
		...Object.values(patientAudioManifest.namingHints),
		...Object.values(patientAudioManifest.namingAnswers),
		...Object.values(patientAudioManifest.assessmentQuestions),
		...Object.values(patientAudioManifest.assessmentHints),
		...Object.values(patientAudioManifest.assessmentAnswers),
		...Object.values(patientAudioManifest.repetitionQuestions),
		...Object.values(patientAudioManifest.comprehensionQuestions),
		...Object.values(patientAudioManifest.spontaneousQuestions),
		...Object.values(patientAudioManifest.feedback),
		...Object.values(patientAudioManifest.milestones),
		...Object.values(patientAudioManifest.remainingQuestions),
	];
	try {
		const path = new URL(source, "http://local-preview").pathname;
		return approved.find((item) => item === path);
	} catch {
		return undefined;
	}
}
