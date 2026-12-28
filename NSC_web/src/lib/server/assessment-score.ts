import {
  calculateAssessmentCategoryScore,
  getAssessmentCategoryKey,
  getRecommendedAssessmentExercise,
  resolveAssessmentCategories,
} from '@/lib/assessment/categories';
import type { VerifyOutput } from '@/lib/assessment/grader';
import { Prisma, prisma } from '@/lib/infrastructure/prisma';
import { ScoreOperationError } from '@/lib/server/score-operation-error';

type SaveAssessmentAnswerInput = {
  assessmentResultId: number;
  setId: number;
  questionId: number;
  responseTime: number;
  answerImageUrl?: string;
  answerBoolean?: boolean;
  verifyResult: VerifyOutput;
};

/** Locks the assessment row for this transaction and ensures it is still open. */
async function lockOpenAssessment(
  tx: Prisma.TransactionClient,
  assessmentResultId: number
) {
  await tx.$queryRaw`
    SELECT assessment_result_id
    FROM "Assessment_Results"
    WHERE assessment_result_id = ${assessmentResultId}
    FOR UPDATE
  `;

  const assessment = await tx.assessmentResult.findUnique({
    where: { assessmentResultId },
    select: {
      endedAt: true,
      setId: true,
      trainingSet: {
        select: { difficultyLevel: { select: { difficultyLevel: true } } },
      },
    },
  });

  if (!assessment) {
    throw new ScoreOperationError('Assessment not found.', 404);
  }
  if (assessment.endedAt) {
    throw new ScoreOperationError('Assessment is already completed.', 400);
  }
  return assessment;
}

function requireCategoryKey(
  questionType: Parameters<typeof getAssessmentCategoryKey>[0]
) {
  const key = getAssessmentCategoryKey(questionType);
  if (!key) {
    throw new ScoreOperationError('Unsupported assessment question type.', 400);
  }
  return key;
}

export async function saveAssessmentAnswer(input: SaveAssessmentAnswerInput) {
  const { assessmentResultId, questionId, verifyResult } = input;

  return prisma.$transaction(async (tx) => {
    const assessment = await lockOpenAssessment(tx, assessmentResultId);

    const setQuestions = await tx.trainingSetQuestion.findMany({
      where: { setId: assessment.setId },
      select: {
        questionId: true,
        question: {
          select: {
            questionType: true,
            difficultyLevel: { select: { difficultyLevel: true } },
          },
        },
      },
    });

    const answeredQuestion = setQuestions.find(
      (q) => q.questionId === questionId
    );
    if (!answeredQuestion || assessment.setId !== input.setId) {
      throw new ScoreOperationError(
        'Question does not belong to the assessment training set.',
        400
      );
    }

    const itemKey = {
      assessmentResultId_questionId: { assessmentResultId, questionId },
    };
    const itemData = {
      asrText: verifyResult.asrText ?? null,
      responseTime: input.responseTime,
      answerImageUrl: input.answerImageUrl ?? null,
      isCorrect: verifyResult.isCorrect,
      correctness: verifyResult.correctness,
      answerBoolean: verifyResult.answerBoolean ?? input.answerBoolean,
    };

    const existingItem = await tx.assessmentItemResult.findUnique({
      where: itemKey,
      select: { assessmentItemResultId: true },
    });
    const item = await tx.assessmentItemResult.upsert({
      where: itemKey,
      update: itemData,
      create: { ...itemData, assessmentResultId, questionId },
    });

    const answers = await tx.assessmentItemResult.findMany({
      where: { assessmentResultId },
      select: { questionId: true, isCorrect: true },
    });
    const isCorrectById = new Map(
      answers.map((a) => [a.questionId, a.isCorrect])
    );

    const categories = await resolveAssessmentCategories(tx);
    const questionsByCategory = new Map(
      categories.map((category) => [
        category.key,
        [] as Array<{ difficultyLevel: number; isCorrect: boolean }>,
      ])
    );

    for (const { questionId: id, question } of setQuestions) {
      const bucket = questionsByCategory.get(
        requireCategoryKey(question.questionType)
      );
      if (!bucket) {
        throw new ScoreOperationError(
          'Assessment question category is not configured.',
          400
        );
      }
      bucket.push({
        difficultyLevel:
          question.difficultyLevel?.difficultyLevel ??
          assessment.trainingSet.difficultyLevel.difficultyLevel,
        isCorrect: isCorrectById.get(id) ?? false,
      });
    }

    const answeredKey = requireCategoryKey(
      answeredQuestion.question.questionType
    );

    for (const { categoryId, key } of categories) {
      const score = calculateAssessmentCategoryScore(
        questionsByCategory.get(key) ?? []
      );
      if (!score) continue;

      // Prisma leaves a field unchanged on update when its value is undefined.
      const linkedItemId =
        key === answeredKey ? item.assessmentItemResultId : undefined;

      const existing = await tx.assessmentCategoryResult.findFirst({
        where: { assessmentResultId, categoryId },
        select: { assessmentCategoryResultId: true },
      });

      if (existing) {
        await tx.assessmentCategoryResult.update({
          where: {
            assessmentCategoryResultId: existing.assessmentCategoryResultId,
          },
          data: { ...score, assessmentItemResultId: linkedItemId },
        });
      } else {
        await tx.assessmentCategoryResult.create({
          data: {
            ...score,
            assessmentResultId,
            categoryId,
            assessmentItemResultId: linkedItemId ?? null,
            recommendedDifficultyId: null,
          },
        });
      }
    }

    return { item, created: !existingItem };
  });
}

export async function completeAssessmentScore(assessmentResultId: number) {
  return prisma.$transaction(async (tx) => {
    // Same lock as saving, so scores can't change while we complete.
    await lockOpenAssessment(tx, assessmentResultId);

    const categories = await resolveAssessmentCategories(tx);
    const keyById = new Map(categories.map((c) => [c.categoryId, c.key]));

    const results = await tx.assessmentCategoryResult.findMany({
      where: { assessmentResultId },
      include: { category: true },
      orderBy: { assessmentCategoryResultId: 'asc' },
    });
    if (results.length === 0) {
      throw new ScoreOperationError(
        'Cannot complete an assessment with no category results.',
        400
      );
    }

    const categoryResults: typeof results = [];
    for (const result of results) {
      const key = keyById.get(result.categoryId);
      if (!key) {
        categoryResults.push(result);
        continue;
      }

      categoryResults.push(
        await tx.assessmentCategoryResult.update({
          where: {
            assessmentCategoryResultId: result.assessmentCategoryResultId,
          },
          data: {
            recommendedDifficultyId: getRecommendedAssessmentExercise(
              key,
              Number(result.totalScore)
            ),
          },
          include: { category: true },
        })
      );
    }

    const assessment = await tx.assessmentResult.update({
      where: { assessmentResultId },
      data: { endedAt: new Date() },
    });

    return { assessment, categoryResults };
  });
}