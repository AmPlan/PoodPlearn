import { average } from './date-utils';

export const REVIEW_PLAN_DAYS = 30;
export const REVIEW_PLAN_STATUS = 'IN_REVIEW';

export type HistoryEntry = {
  sessionId: number;
  categoryId: number;
  categoryName: string;
  difficultyId: number;
  difficultyLevel: number;
  difficultyName: string;
  totalScore: number;
  averageResponseTime: number;
  averageHintUsed: number;
  questionCount: number;
  scorePercent: number;
  endedAt: Date;
};

export type CategorySummary = {
  categoryId: number;
  categoryName: string;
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
  category: { categoryId: number; categoryName: string };
  difficultyLevel: { difficultyId: number; difficultyLevel: number; difficultyName: string };
  setQuestions: Array<{ questionId: number }>;
};

export type CategoryCandidate = CategorySummary;

export type InitialAssessmentCandidate = CategoryCandidate & {
  difficultyId: number | null;
};

export type InitialAssessmentCategoryResult = {
  categoryId: number;
  categoryName: string;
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
    category: { categoryId: number; categoryName: string };
    difficultyLevel: { difficultyId: number; difficultyLevel: number; difficultyName: string };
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
  let priorityScore = 0;

  if (averageScorePercent < 50) priorityScore += 3;
  else if (averageScorePercent < 75) priorityScore += 2;

  if (averageHintUsed >= 2) priorityScore += 2;
  else if (averageHintUsed >= 1) priorityScore += 1;

  if (averageResponseTime > 7) priorityScore += 1;

  if (trend < 0) priorityScore += 2;
  else if (trend === 0) priorityScore += 1;

  return priorityScore;
}

export function buildHistoryEntries(items: RawHistoryItem[]): HistoryEntry[] {
  return items
    .filter((item): item is RawHistoryItem & { endedAt: Date } => item.endedAt !== null)
    .map((item) => {
      const questionCount = item.trainingSet.setQuestions.length;
      const totalScore = Number(item.totalScore);

      return {
        sessionId: item.sessionId,
        categoryId: item.trainingSet.categoryId,
        categoryName: item.trainingSet.category.categoryName,
        difficultyId: item.trainingSet.difficultyId,
        difficultyLevel: item.trainingSet.difficultyLevel.difficultyLevel,
        difficultyName: item.trainingSet.difficultyLevel.difficultyName,
        totalScore,
        averageResponseTime: Number(item.averageResponseTime),
        averageHintUsed: Number(item.averageHintUsed),
        questionCount,
        scorePercent: questionCount > 0 ? (totalScore / questionCount) * 100 : 0,
        endedAt: item.endedAt,
      };
    });
}

type CategoryAccumulator = {
  categoryId: number;
  categoryName: string;
  latestScorePercent: number;
  sessionCount: number;
  scoreValues: number[];
  timeValues: number[];
  hintValues: number[];
  trendPoints: Array<{ scorePercent: number; endedAt: Date }>;
};

function calculateTrend(points: Array<{ scorePercent: number; endedAt: Date }>): number {
  if (points.length < 2) return 0;

  const orderedPoints = [...points].sort(
    (left, right) => left.endedAt.getTime() - right.endedAt.getTime()
  );
  const firstTimestamp = orderedPoints[0].endedAt.getTime();
  const xValues = orderedPoints.map(
    (point) => (point.endedAt.getTime() - firstTimestamp) / 86_400_000
  );
  const meanX = average(xValues);
  const meanY = average(orderedPoints.map((point) => point.scorePercent));
  const denominator = xValues.reduce((sum, value) => sum + (value - meanX) ** 2, 0);

  if (denominator === 0) {
    return orderedPoints[orderedPoints.length - 1].scorePercent - orderedPoints[0].scorePercent;
  }

  return orderedPoints.reduce(
    (sum, point, index) =>
      sum + (xValues[index] - meanX) * (point.scorePercent - meanY),
    0
  ) / denominator;
}

export function summarizeCategories(historyEntries: HistoryEntry[]): CategorySummary[] {
  const accumulators = new Map<number, CategoryAccumulator>();

  for (const entry of historyEntries) {
    const acc = accumulators.get(entry.categoryId) ?? {
      categoryId: entry.categoryId,
      categoryName: entry.categoryName,
      latestScorePercent: entry.scorePercent,
      sessionCount: 0,
      scoreValues: [],
      timeValues: [],
      hintValues: [],
      trendPoints: [],
    };

    acc.scoreValues.push(entry.scorePercent);
    acc.timeValues.push(entry.averageResponseTime);
    acc.hintValues.push(entry.averageHintUsed);
    acc.trendPoints.push({ scorePercent: entry.scorePercent, endedAt: entry.endedAt });
    acc.sessionCount += 1;

    accumulators.set(entry.categoryId, acc);
  }

  return [...accumulators.values()].map((acc) => {
    const averageScorePercent = average(acc.scoreValues);
    const averageResponseTime = average(acc.timeValues);
    const averageHintUsed = average(acc.hintValues);
    const trend = calculateTrend(acc.trendPoints);

    return {
      categoryId: acc.categoryId,
      categoryName: acc.categoryName,
      averageScorePercent,
      averageResponseTime,
      averageHintUsed,
      latestScorePercent: acc.latestScorePercent,
      trend,
      sessionCount: acc.sessionCount,
      priorityScore: calculatePriorityScore(
        averageScorePercent,
        averageHintUsed,
        averageResponseTime,
        trend
      ),
    };
  });
}

/** Ranks categories from an initial assessment by score percentage. */
export function buildInitialAssessmentCandidates(
  results: InitialAssessmentCategoryResult[]
): InitialAssessmentCandidate[] {
  const categoriesById = new Map<number, InitialAssessmentCandidate>();

  for (const result of results) {
    if (categoriesById.has(result.categoryId)) continue;

    const totalScore = Number(result.totalScore);
    const maxScore = Number(result.maxScore);
    if (!Number.isFinite(totalScore) || !Number.isFinite(maxScore) || maxScore <= 0) continue;

    const scorePercent = (totalScore / maxScore) * 100;
    categoriesById.set(result.categoryId, {
      categoryId: result.categoryId,
      categoryName: result.categoryName,
      averageScorePercent: scorePercent,
      averageResponseTime: 0,
      averageHintUsed: 0,
      latestScorePercent: scorePercent,
      trend: 0,
      sessionCount: 0,
      priorityScore: 0,
      difficultyId: result.recommendedDifficultyId,
    });
  }

  const ranked = [...categoriesById.values()].sort(
    (left, right) =>
      left.averageScorePercent - right.averageScorePercent ||
      left.categoryId - right.categoryId
  );
  return ranked;
}

/** Steps the patient down one difficulty level if their recent scores are poor. */
export function pickDifficultyLevel(
  currentDifficultyLevel: number,
  latestScorePercent: number,
  difficultyLevels: Array<{ difficultyId: number; difficultyLevel: number; difficultyName: string }>
) {
  const sorted = [...difficultyLevels].sort((a, b) => a.difficultyLevel - b.difficultyLevel);
  const currentIndex = sorted.findIndex((d) => d.difficultyLevel === currentDifficultyLevel);
  const current = currentIndex >= 0 ? sorted[currentIndex] : sorted[0] ?? null;

  if (!current) return null;

  if (latestScorePercent < 50 && currentIndex > 0) {
    return sorted[currentIndex - 1];
  }

  return current;
}

function toFallbackCandidate(trainingSet: AvailableTrainingSet): CategoryCandidate {
  return {
    categoryId: trainingSet.categoryId,
    categoryName: trainingSet.category.categoryName,
    averageScorePercent: 0,
    averageResponseTime: 0,
    averageHintUsed: 0,
    latestScorePercent: 0,
    trend: 0,
    sessionCount: 0,
    priorityScore: 0,
  };
}

/**
 * Ranks categories that have training content at the recommended difficulty,
 * highest priority first. Falls back to any available training set if none
 * of the summarized categories has content at that difficulty (e.g. a
 * first-time patient with no history yet).
 */
export function buildCategoryCandidates(
  categorySummaries: CategorySummary[],
  recommendedDifficultyId: number,
  availableTrainingSets: AvailableTrainingSet[]
): CategoryCandidate[] {
  const categorySource =
    categorySummaries.length > 0
      ? categorySummaries
      : [...new Map(availableTrainingSets.map((ts) => [ts.categoryId, ts])).values()].map(
          toFallbackCandidate
        );

  const categoriesWithDifficulty = new Map<number, CategoryCandidate>();

  for (const summary of categorySource) {
    const hasSet = availableTrainingSets.some(
      (ts) => ts.categoryId === summary.categoryId && ts.difficultyId === recommendedDifficultyId
    );
    if (hasSet) {
      categoriesWithDifficulty.set(summary.categoryId, summary);
    }
  }

  const candidates = [...categoriesWithDifficulty.values()];

  if (candidates.length === 0) {
    const fallbackSet =
      availableTrainingSets.find((ts) => ts.difficultyId === recommendedDifficultyId) ??
      availableTrainingSets[0];

    return fallbackSet ? [toFallbackCandidate(fallbackSet)] : [];
  }

  return candidates.sort((left, right) => {
    if (right.priorityScore !== left.priorityScore) return right.priorityScore - left.priorityScore;
    if (left.averageScorePercent !== right.averageScorePercent) {
      return left.averageScorePercent - right.averageScorePercent;
    }
    if (left.averageHintUsed !== right.averageHintUsed) return right.averageHintUsed - left.averageHintUsed;
    if (left.trend !== right.trend) return left.trend - right.trend;
    return 0;
  });
}