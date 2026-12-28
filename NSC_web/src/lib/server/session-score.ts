import { keepLatestItemsByQuestionId } from '@/lib/server/latest-item-results';
import { Prisma, prisma } from '@/lib/infrastructure/prisma';
import { ScoreOperationError } from '@/lib/server/score-operation-error';

type Tx = Prisma.TransactionClient;

type SaveSessionAnswerInput = {
  sessionId: number;
  questionId: number;
  responseTime: number;
  hintsUsed: number;
  asrText?: string;
  score: number;
  correctness: number;
  answerImageUrl?: string;
  answerBoolean?: boolean;
};

type ScoredItem = {
  score: unknown;
  responseTime: unknown;
  hintsUsed: number | null;
};

type CategoryStats = {
  totalScore: number;
  averageResponseTime: number;
  averageHintUsed: number;
  scorePercent: number;
};

const sum = <T>(items: T[], pick: (item: T) => number) =>
  items.reduce((total, item) => total + pick(item), 0);

function summarizeItems(items: ScoredItem[]): CategoryStats {
  const count = items.length;
  const totalScore = sum(items, (item) => Number(item.score));

  return {
    totalScore,
    averageResponseTime: sum(items, (item) => Number(item.responseTime)) / count,
    averageHintUsed: sum(items, (item) => item.hintsUsed ?? 0) / count,
    scorePercent: (totalScore / count) * 100,
  };
}

export async function saveSessionAnswer(input: SaveSessionAnswerInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw<Array<{ session_category_id: number }>>`
      SELECT session_category_id
      FROM "Session_Category_Results"
      WHERE session_id = ${input.sessionId} AND ended_at IS NULL
      ORDER BY session_category_id DESC
      FOR UPDATE
    `;

    const category = await tx.sessionCategoryResult.findFirst({
      where: { sessionId: input.sessionId, endedAt: null },
      orderBy: { sessionCategoryId: 'desc' },
    });
    if (!category) {
      throw new ScoreOperationError(
        'Active session category not found for this session.',
        400
      );
    }

    const questionInSet = await tx.trainingSetQuestion.findUnique({
      where: {
        setId_questionId: {
          setId: category.setId,
          questionId: input.questionId,
        },
      },
      select: { questionId: true },
    });
    if (!questionInSet) {
      throw new ScoreOperationError(
        'Question does not belong to the active session training set.',
        400
      );
    }

    return tx.sessionItemResult.create({
      data: {
        sessionCategoryId: category.sessionCategoryId,
        questionId: input.questionId,
        asrText: input.asrText ?? null,
        hintsUsed: input.hintsUsed,
        score: input.score,
        responseTime: input.responseTime,
        correctness: input.correctness,
        answerImageUrl: input.answerImageUrl ?? null,
        answerBoolean: input.answerBoolean,
      },
    });
  });
}

async function markScheduleCompleted(
  tx: Tx,
  { dailyPlanScheduleId, patientId, sessionId }: {
    dailyPlanScheduleId: number;
    patientId: number;
    sessionId: number;
  }
) {
  await tx.dailyPlanSchedule.update({
    where: {
      dailyPlanScheduleId,
      trainingPlan: { patientId },
    },
    data: { status: 'COMPLETED', sessionId },
  });
}

async function touchProgressTracking(tx: Tx, patientId: number) {
  const now = new Date();
  const existing = await tx.progressTracking.findFirst({
    where: { patientId },
    orderBy: { lastUpdate: 'desc' },
  });

  if (!existing) {
    return tx.progressTracking.create({ data: { patientId, lastUpdate: now } });
  }

  return tx.progressTracking.update({
    where: { progressTrackingId: existing.progressTrackingId },
    data: { lastUpdate: now },
  });
}

const blend = (oldValue: number | null | undefined, newValue: number) =>
  oldValue == null ? newValue : (oldValue + newValue) / 2;

async function upsertProgressCategory(
  tx: Tx,
  progressTrackingId: number,
  categoryId: number,
  stats: CategoryStats
) {
  const key = { progressTrackingId_categoryId: { progressTrackingId, categoryId } };
  const existing = await tx.progressCategory.findUnique({ where: key });

  if (!existing) {
    await tx.progressCategory.create({
      data: {
        progressTrackingId,
        categoryId,
        averageScorePercentage: stats.scorePercent,
        latestScorePercent: stats.scorePercent,
        averageHintUsed: stats.averageHintUsed,
        averageResponseTime: stats.averageResponseTime,
        trend: 0,
      },
    });
    return;
  }

  await tx.progressCategory.update({
    where: key,
    data: {
      averageScorePercentage: blend(existing.averageScorePercentage, stats.scorePercent),
      latestScorePercent: stats.scorePercent,
      averageHintUsed: blend(existing.averageHintUsed, stats.averageHintUsed),
      averageResponseTime: blend(existing.averageResponseTime, stats.averageResponseTime),
      trend: stats.scorePercent - (existing.latestScorePercent ?? stats.scorePercent),
    },
  });
}

export async function completeSessionScore(input: {
  sessionId: number;
  patientId: number;
  dailyPlanScheduleId?: number;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw<Array<{ session_category_id: number }>>`
      SELECT session_category_id
      FROM "Session_Category_Results"
      WHERE session_id = ${input.sessionId}
      FOR UPDATE
    `;

    const categories = await tx.sessionCategoryResult.findMany({
      where: { sessionId: input.sessionId },
      include: { trainingSet: { select: { categoryId: true } } },
      orderBy: { sessionCategoryId: 'asc' },
    });
    if (categories.length === 0) {
      throw new ScoreOperationError(
        'Cannot complete a session with no items.',
        400
      );
    }
    if (categories.some((category) => category.endedAt !== null)) {
      throw new ScoreOperationError('Session is already completed.', 400);
    }

    const items = await tx.sessionItemResult.findMany({
      where: {
        sessionCategoryId: {
          in: categories.map((category) => category.sessionCategoryId),
        },
      },
      include: {
        question: {
          include: { trainingSets: { select: { setId: true } } },
        },
      },
    });
    const latestItems = keepLatestItemsByQuestionId(
      items,
      (item) => item.questionId,
      (item) => item.sessionItemId
    );

    const categoryStats = categories
      .map((category) => {
        const categoryItems = latestItems.filter((item) =>
          item.question.trainingSets.some(
            (relation) => relation.setId === category.setId
          )
        );
        return { category, items: categoryItems };
      })
      .filter(({ items: categoryItems }) => categoryItems.length > 0)
      .map(({ category, items: categoryItems }) => ({
        category,
        stats: summarizeItems(categoryItems),
      }));

    const endedAt = new Date();
    const categoryStatsById = new Map(
      categoryStats.map(({ category, stats }) => [
        category.sessionCategoryId,
        stats,
      ])
    );
    const updatedCategories = [];

    for (const category of categories) {
      const stats = categoryStatsById.get(category.sessionCategoryId);
      updatedCategories.push(
        await tx.sessionCategoryResult.update({
          where: { sessionCategoryId: category.sessionCategoryId },
          data: {
            ...(stats
              ? {
                  totalScore: stats.totalScore,
                  averageResponseTime: stats.averageResponseTime,
                  averageHintUsed: stats.averageHintUsed,
                }
              : {}),
            endedAt,
          },
        })
      );
    }

    if (input.dailyPlanScheduleId !== undefined) {
      await markScheduleCompleted(tx, {
        dailyPlanScheduleId: input.dailyPlanScheduleId,
        patientId: input.patientId,
        sessionId: input.sessionId,
      });
    }

    const progressTracking = await touchProgressTracking(tx, input.patientId);
    for (const { category, stats } of categoryStats) {
      await upsertProgressCategory(
        tx,
        progressTracking.progressTrackingId,
        category.trainingSet.categoryId,
        stats
      );
    }

    return {
      sessionId: input.sessionId,
      patientId: input.patientId,
      categories: updatedCategories,
    };
  });
}
