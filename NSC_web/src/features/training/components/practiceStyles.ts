export const practicePage =
	"min-h-[calc(100dvh_-_var(--preview-bar-height,0px))] bg-[radial-gradient(ellipse_at_top_right,#dcefe5_0%,transparent_58%),linear-gradient(180deg,#f8fcfa_0%,#f3f9f5_72%,#e6f3ec_100%)] text-[#173d3f]";
export const practiceScene =
	"mx-auto flex min-h-[calc(100dvh_-_var(--preview-bar-height,0px))] w-full max-w-[1440px] flex-col px-4 py-3 sm:px-8 sm:py-5 lg:px-14";
export const practiceImageScene =
	"grid flex-1 items-center gap-5 py-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] lg:gap-10 lg:py-2";
export const practiceImageHeading =
	"max-w-4xl text-balance text-center text-3xl font-semibold leading-snug text-[#31584f] outline-none sm:text-4xl";
export const practiceControls =
	"flex w-full min-w-0 flex-col items-center justify-center gap-4 lg:gap-5";
export const practiceQuietButton =
	"inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-lg font-semibold text-[#436c65] outline-none transition hover:bg-white/80 focus-visible:ring-4 focus-visible:ring-[#9eddd1] disabled:opacity-50";
export const practiceAction =
	"inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/90 px-5 text-lg font-semibold text-[#31786e] shadow-[0_4px_20px_#13554a08] outline-none transition hover:bg-[#e4f3ed] focus-visible:ring-4 focus-visible:ring-[#9eddd1] disabled:opacity-50";
const practiceMicBase =
	"relative flex shrink-0 items-center justify-center rounded-full text-white shadow-[0_16px_40px_#178e7e26] ring-[8px] ring-[#d9f0e8]/70 outline-none transition hover:scale-[1.02] focus-visible:ring-[#97d6c6] focus-visible:ring-offset-4 disabled:opacity-50";
export const practiceMic = `${practiceMicBase} h-36 w-36 sm:h-44 sm:w-44 lg:h-48 lg:w-48`;
export const repetitionMic = `${practiceMicBase} h-36 w-36 sm:h-44 sm:w-44 lg:h-[clamp(9rem,20dvh,12rem)] lg:w-[clamp(9rem,20dvh,12rem)]`;
export const repetitionAction =
	"inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white/95 px-6 text-xl font-semibold text-[#31786e] shadow-[0_6px_22px_#13554a10] outline-none transition hover:bg-[#e4f3ed] focus-visible:ring-4 focus-visible:ring-[#9eddd1] disabled:opacity-50 sm:min-h-14 [&_svg]:h-6 [&_svg]:w-6";
