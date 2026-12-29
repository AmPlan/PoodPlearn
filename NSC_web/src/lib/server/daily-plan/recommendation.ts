import { average } from '../../shared/utils/date-utils';

export const REVIEW_PLAN_DAYS = 30;
export const REVIEW_PLAN_STATUS = 'IN_REVIEW';

const MS_PER_DAY = 86_400_000;

type Category = { categoryId: number; categoryName: string };
type Difficulty = { difficultyId: number; difficultyLevel: number; difficultyName: string };

export type HistoryEntry = Category &
  Difficulty & {
    sessionId: number;
    totalScore: number;
    averageResponseTime: number;
    averageHintUsed: number;
    questionCount: number;
    scorePercent: number;
    endedAt: Date;
  };

export type CategorySummary = Category & {
  averageScorePercent: number;
  averageResponseTime: number;
  averageHintUsed: number;
  latestScorePercent: number;
  trend: number;
  sessionCount: number;
  priorityScore: number;
};

export type AvailableTrainingSet = {
  setId: number;
  categoryId: number;
  difficultyId: number;
  category: Category;
  difficultyLevel: Difficulty;
  setQuestions: Array<{ questionId: number }>;
};

export type CategoryCandidate = CategorySummary;

export type InitialAssessmentCandidate = CategoryCandidate & {
  difficultyId: number | null;
};

export type InitialAssessmentCategoryResult = Category & {
  totalScore: unknown;
  maxScore: unknown;
  recommendedDifficultyId: number | null;
};

export type GeneratedDailyPlan = {
  scheduledDate: Date;
  planRole: 'MAIN' | 'SECONDARY';
  trainingPlan: {
    trainingPlanId: number;
    categoryId: number;
    difficultyId: number;
    planRole: string;
    category: Category;
    difficultyLevel: Difficulty;
  };
  dailyPlanSchedule: { dailyPlanScheduleId: number; status: string };
};

type RawHistoryItem = {
  sessionId: number;
  totalScore: unknown;
  averageResponseTime: unknown;
  averageHintUsed: unknown;
  endedAt: Date | null;
  trainingSet: {
    categoryId: number;
    difficultyId: number;
    category: { categoryName: string };
    difficultyLevel: { difficultyLevel: number; difficultyName: string };
    setQuestions: Array<{ questionId: number }>;
  };
};

/** Weighted score used to rank categories by how urgently they need practice. */
export function calculatePriorityScore(
  averageScorePercent: number,
  averageHintUsed: number,
  averageResponseTime: number,
  trend: number
): number {
  const scoreWeight = averageScorePercent < 50 ? 3 : averageScorePercent < 75 ? 2 : 0;
  const hintWeight = averageHintUsed >= 2 ? 2 : averageHintUsed >= 1 ? 1 : 0;
  const timeWeight = averageResponseTime > 7 ? 1 : 0;
  const trendWeight = trend < 0 ? 2 : trend === 0 ? 1 : 0;

  return scoreWeight + hintWeight + timeWeight + trendWeight;
}

export function buildHistoryEntries(items: RawHistoryItem[]): HistoryEntry[] {
  return items.flatMap(({ trainingSet, endedAt, ...item }) => {
    if (!endedAt) return [];

    const questionCount = trainingSet.setQuestions.length;
    const totalScore = Number(item.totalScore);

    return {
      sessionId: item.sessionId,
      categoryId: trainingSet.categoryId,
      categoryName: trainingSet.category.categoryName,
      difficultyId: trainingSet.difficultyId,
      difficultyLevel: trainingSet.difficultyLevel.difficultyLevel,
      difficultyName: trainingSet.difficultyLevel.difficultyName,
      totalScore,
      averageResponseTime: Number(item.averageResponseTime),
      averageHintUsed: Number(item.averageHintUsed),
      questionCount,
      scorePercent: questionCount > 0 ? (totalScore / questionCount) * 100 : 0,
      endedAt,
    };
  });
}

/** Least-squares slope of score percentage, in points per day. */
function calculateTrend(entries: HistoryEntry[]): number {
  if (entries.length < 2) return 0;

  const ordered = [...entries].sort((a, b) => a.endedAt.getTime() - b.endedAt.getTime());
  const first = ordered[0];
  const last = ordered[ordered.length - 1];

  const days = ordered.map((e) => (e.endedAt.getTime() - first.endedAt.getTime()) / MS_PER_DAY);
  const meanDay = average(days);
  const meanScore = average(ordered.map((e) => e.scorePercent));
  const variance = days.reduce((sum, day) => sum + (day - meanDay) ** 2, 0);

  // All sessions ended at the same instant, so there is no slope to fit.
  if (variance === 0) return last.scorePercent - first.scorePercent;

  const covariance = ordered.reduce(
    (sum, e, i) => sum + (days[i] - meanDay) * (e.scorePercent - meanScore),
    0
  );
  return covariance / variance;
}

/** Expects entries ordered newest first: the first one per category is "latest". */
export function summarizeCategories(historyEntries: HistoryEntry[]): CategorySummary[] {
  const entriesByCategory = new Map<number, HistoryEntry[]>();

  for (const entry of historyEntries) {
    const group = entriesByCategory.get(entry.categoryId);
    if (group) group.push(entry);
    else entriesByCategory.set(entry.categoryId, [entry]);
  }

  return [...entriesByCategory.values()].map((entries) => {
    const [latest] = entries;
    const averageScorePercent = average(entries.map((e) => e.scorePercent));
    const averageResponseTime = average(entries.map((e) => e.averageResponseTime));
    const averageHintUsed = average(entries.map((e) => e.averageHintUsed));
    const trend = calculateTrend(entries);

    return {
      categoryId: latest.categoryId,
      categoryName: latest.categoryName,
      averageScorePercent,
      averageResponseTime,
      averageHintUsed,
      latestScorePercent: latest.scorePercent,
      trend,
      sessionCount: entries.length,
      priorityScore: calculatePriorityScore(
        averageScorePercent,
        averageHintUsed,
        averageResponseTime,
        trend
      ),
    };
  });
}

/** A candidate with no training history behind it. */
function createCandidate(
  { categoryId, categoryName }: Category,
  scorePercent = 0
): CategoryCandidate {
  return {
    categoryId,
    categoryName,
    averageScorePercent: scorePercent,
    averageResponseTime: 0,
    averageHintUsed: 0,
    latestScorePercent: scorePercent,
    trend: 0,
    sessionCount: 0,
    priorityScore: 0,
  };
}

/** Ranks categories from an initial assessment by score percentage, lowest first. */
export function buildInitialAssessmentCandidates(
  results: InitialAssessmentCategoryResult[]
): InitialAssessmentCandidate[] {
  const candidates = new Map<number, InitialAssessmentCandidate>();

  for (const result of results) {
    const totalScore = Number(result.totalScore);
    const maxScore = Number(result.maxScore);
    const isValid = Number.isFinite(totalScore) && Number.isFinite(maxScore) && maxScore > 0;
    // The first valid result for each category wins.
    if (!isValid || candidates.has(result.categoryId)) continue;

    candidates.set(result.categoryId, {
      ...createCandidate(result, (totalScore / maxScore) * 100),
      difficultyId: result.recommendedDifficultyId,
    });
  }

  return [...candidates.values()].sort(
    (a, b) => a.averageScorePercent - b.averageScorePercent || a.categoryId - b.categoryId
  );
}

/** Steps the patient down one difficulty level if their latest score is poor. */
export function pickDifficultyLevel(
  currentDifficultyLevel: number,
  latestScorePercent: number,
  difficultyLevels: Difficulty[]
): Difficulty | null {
  const sorted = [...difficultyLevels].sort((a, b) => a.difficultyLevel - b.difficultyLevel);
  const index = sorted.findIndex((d) => d.difficultyLevel === currentDifficultyLevel);

  if (latestScorePercent < 50 && index > 0) return sorted[index - 1];

  // An unknown current level falls back to the easiest one.
  return sorted[index] ?? sorted[0] ?? null;
}

/**
 * Ranks categories that have content at the recommended difficulty, highest
 * priority first. With no history, every available category is considered.
 * If none qualifies, returns a single fallback from the available sets.
 */
export function buildCategoryCandidates(
  categorySummaries: CategorySummary[],
  recommendedDifficultyId: number,
  availableTrainingSets: AvailableTrainingSet[]
): CategoryCandidate[] {
  const source =
    categorySummaries.length > 0
      ? categorySummaries
      : [...new Map(availableTrainingSets.map((ts) => [ts.categoryId, ts.category])).entries()].map(
          ([categoryId, category]) => createCandidate({ ...category, categoryId })
        );

  const matchingSets = availableTrainingSets.filter(
    (ts) => ts.difficultyId === recommendedDifficultyId
  );
  const matchingIds = new Set(matchingSets.map((ts) => ts.categoryId));
  const candidates = source.filter((c) => matchingIds.has(c.categoryId));

  if (candidates.length === 0) {
    const fallback = matchingSets[0] ?? availableTrainingSets[0];
    return fallback
      ? [createCandidate({ ...fallback.category, categoryId: fallback.categoryId })]
      : [];
  }

  return candidates.sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      a.averageScorePercent - b.averageScorePercent ||
      b.averageHintUsed - a.averageHintUsed ||
      a.trend - b.trend
  );
}