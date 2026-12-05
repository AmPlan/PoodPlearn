import {
  calculateAssessmentCategoryScore,
  getAssessmentCategoryKey,
  getRecommendedAssessmentExercise,
  resolveAssessmentCategories,
} from '@/lib/assessmentCategories';
import { prisma } from '@/lib/prisma';
import type { VerifyOutput } from '@/lib/grader';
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

export async function saveAssessmentAnswer(input: SaveAssessmentAnswerInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw<Array<{ assessment_result_id: number }>>`
      SELECT assessment_result_id
      FROM "Assessment_Results"
      WHERE assessment_result_id = ${input.assessmentResultId}
      FOR UPDATE
    `;

    const assessment = await tx.assessmentResult.findUnique({
      where: { assessmentResultId: input.assessmentResultId },
      select: {
        endedAt: true,
        setId: true,
        trainingSet: {
          select: {
            difficultyLevel: { select: { difficultyLevel: true } },
          },
        },
      },
    });

    if (!assessment) {
      throw new ScoreOperationError('Assessment not found.', 404);
    }
    if (assessment.endedAt) {
      throw new ScoreOperationError('Assessment is already completed.', 400);
    }

    const questionInSet = await tx.trainingSetQuestion.findUnique({
      where: {
        setId_questionId: {
          setId: assessment.setId,
          questionId: input.questionId,
        },
      },
      select: { questionId: true },
    });
    if (!questionInSet || assessment.setId !== input.setId) {
      throw new ScoreOperationError(
        'Question does not belong to the assessment training set.',
        400
      );
    }

    const existingItem = await tx.assessmentItemResult.findUnique({
      where: {
        assessmentResultId_questionId: {
          assessmentResultId: input.assessmentResultId,
          questionId: input.questionId,
        },
      },
      select: { assessmentItemResultId: true },
    });

    const itemData = {
      asrText: input.verifyResult.asrText ?? null,
      responseTime: input.responseTime,
      answerImageUrl: input.answerImageUrl ?? null,
      isCorrect: input.verifyResult.isCorrect,
      correctness: input.verifyResult.correctness,
      answerBoolean: input.verifyResult.answerBoolean ?? input.answerBoolean,
    };

    const item = existingItem
      ? await tx.assessmentItemResult.update({
          where: {
            assessmentItemResultId: existingItem.assessmentItemResultId,
          },
          data: itemData,
        })
      : await tx.assessmentItemResult.create({
          data: {
            ...itemData,
            assessmentResultId: input.assessmentResultId,
            questionId: input.questionId,
          },
        });

    const categories = await resolveAssessmentCategories(tx);
    const setQuestions = await tx.trainingSetQuestion.findMany({
      where: { setId: assessment.setId },
      select: {
        questionId: true,
        question: {
          select: {
            questionType: true,
            difficultyLevel: {
              select: { difficultyLevel: true },
            },
          },
        },
      },
    });
    const items = await tx.assessmentItemResult.findMany({
      where: { assessmentResultId: input.assessmentResultId },
      include: {
        question: {
          select: {
            questionType: true,
            difficultyLevel: {
              select: { difficultyLevel: true },
            },
          },
        },
      },
    });

    const savedItem = items.find(
      (assessmentItem) =>
        assessmentItem.assessmentItemResultId === item.assessmentItemResultId
    );
    if (!savedItem) {
      throw new ScoreOperationError(
        'Saved assessment item was not found.',
        500
      );
    }
    const savedItemCategoryKey = getAssessmentCategoryKey(
      savedItem.question.questionType
    );
    if (!savedItemCategoryKey) {
      throw new ScoreOperationError(
        'Unsupported assessment question type.',
        400
      );
    }

    const itemsByQuestionId = new Map(items.map((assessmentItem) => [
      assessmentItem.questionId,
      assessmentItem,
    ]));
    const questionsByCategory = new Map(
      categories.map((category) => [category.key, [] as Array<{
        difficultyLevel: number;
        isCorrect: boolean;
      }>] )
    );
    for (const setQuestion of setQuestions) {
      const categoryKey = getAssessmentCategoryKey(
        setQuestion.question.questionType
      );
      if (!categoryKey) {
        throw new ScoreOperationError(
          'Unsupported assessment question type.',
          400
        );
      }
      const questionScores = questionsByCategory.get(categoryKey);
      if (!questionScores) {
        throw new ScoreOperationError(
          'Assessment question category is not configured.',
          400
        );
      }

      const questionDifficulty =
        setQuestion.question.difficultyLevel?.difficultyLevel ??
        assessment.trainingSet.difficultyLevel.difficultyLevel;
      const answer = itemsByQuestionId.get(setQuestion.questionId);
      questionScores.push({
        difficultyLevel: questionDifficulty,
        isCorrect: answer?.isCorrect ?? false,
      });
    }

    const categoryScores = new Map(categories.map((category) => [
      category.categoryId,
      calculateAssessmentCategoryScore(
        questionsByCategory.get(category.key) ?? []
      ),
    ]));

    for (const category of categories) {
      const score = categoryScores.get(category.categoryId);
      if (!score) continue;

      const isSavedItemCategory = category.key === savedItemCategoryKey;
      const existingCategory = await tx.assessmentCategoryResult.findFirst({
        where: {
          assessmentResultId: input.assessmentResultId,
          categoryId: category.categoryId,
        },
        select: { assessmentCategoryResultId: true },
      });

      if (existingCategory) {
        await tx.assessmentCategoryResult.update({
          where: {
            assessmentCategoryResultId:
              existingCategory.assessmentCategoryResultId,
          },
          data: {
            ...score,
            ...(isSavedItemCategory
              ? { assessmentItemResultId: item.assessmentItemResultId }
              : {}),
          },
        });
      } else {
        await tx.assessmentCategoryResult.create({
          data: {
            assessmentResultId: input.assessmentResultId,
            categoryId: category.categoryId,
            assessmentItemResultId: isSavedItemCategory
              ? item.assessmentItemResultId
              : null,
            ...score,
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
    const assessment = await tx.assessmentResult.findUnique({
      where: { assessmentResultId },
    });
    if (!assessment) {
      throw new ScoreOperationError('Assessment not found.', 404);
    }
    if (assessment.endedAt) {
      throw new ScoreOperationError('Assessment is already completed.', 400);
    }

    const categories = await resolveAssessmentCategories(tx);
    const categoryResults = await tx.assessmentCategoryResult.findMany({
      where: { assessmentResultId },
    });
    if (categoryResults.length === 0) {
      throw new ScoreOperationError(
        'Cannot complete an assessment with no category results.',
        400
      );
    }

    const completion = await tx.assessmentResult.updateMany({
      where: {
        assessmentResultId,
        endedAt: null,
      },
      data: {
        endedAt: new Date(),
      },
    });
    if (completion.count !== 1) {
      throw new ScoreOperationError(
        'Assessment is already completed.',
        400
      );
    }

    const resultsByCategoryId = new Map(
      categoryResults.map((result) => [result.categoryId, result])
    );

    for (const category of categories) {
      const result = resultsByCategoryId.get(category.categoryId);
      if (!result) continue;

      await tx.assessmentCategoryResult.update({
        where: {
          assessmentCategoryResultId: result.assessmentCategoryResultId,
        },
        data: {
          recommendedDifficultyId: getRecommendedAssessmentExercise(
            category.key,
            Number(result.totalScore),
            Number(result.maxScore)
          ),
        },
      });
    }

    const updatedAssessment = await tx.assessmentResult.findUnique({
      where: { assessmentResultId },
    });
    const refreshedCategoryResults =
      await tx.assessmentCategoryResult.findMany({
        where: { assessmentResultId },
        include: { category: true },
        orderBy: { assessmentCategoryResultId: 'asc' },
      });

    return {
      assessment: updatedAssessment,
      categoryResults: refreshedCategoryResults,
    };
  });
}
