import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client";
import {
  seedCategories,
  seedDifficultyLevels,
  standardAssessmentSeed,
  trainingSetSeeds,
  type SeedQuestion,
  type SeedTrainingSet,
} from "./seed/index";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set before seeding the database.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function ensureCategory(categoryName: string) {
  const existing = await prisma.category.findFirst({
    where: { categoryName },
  });

  return existing ?? prisma.category.create({ data: { categoryName } });
}

async function ensureDifficultyLevel(level: (typeof seedDifficultyLevels)[number]) {
  const existing = await prisma.difficultyLevel.findFirst({
    where: { difficultyLevel: level.difficultyLevel },
  });

  return existing ?? prisma.difficultyLevel.create({ data: level });
}

async function canUpdateQuestion(tx: Prisma.TransactionClient, setId: number, questionId: number) {
  const [otherSetUsage, assessmentUsage, sessionUsage] = await Promise.all([
    tx.trainingSetQuestion.count({
      where: { questionId, setId: { not: setId } },
    }),
    tx.assessmentItemResult.count({ where: { questionId } }),
    tx.sessionItemResult.count({ where: { questionId } }),
  ]);

  return otherSetUsage === 0 && assessmentUsage === 0 && sessionUsage === 0;
}

async function syncQuestionDetails(
  tx: Prisma.TransactionClient,
  questionId: number,
  question: SeedQuestion,
) {
  switch (question.questionType) {
    case "NAMING":
      await tx.namingQuestion.upsert({
        where: { questionId },
        create: { questionId, ...question.naming },
        update: question.naming,
      });
      break;
    case "COMPREHENSION_IMAGE":
      await tx.comprehensionImageQuestion.upsert({
        where: { questionId },
        create: { questionId, ...question.comprehensionImage },
        update: question.comprehensionImage,
      });
      break;
    case "COMPREHENSION":
      await tx.comprehensionQuestion.upsert({
        where: { questionId },
        create: { questionId, ...question.comprehension },
        update: question.comprehension,
      });
      break;
    case "REPETITION":
      await tx.repetitionQuestion.upsert({
        where: { questionId },
        create: { questionId, ...question.repetition },
        update: question.repetition,
      });
      break;
    case "SPONTANEOUS":
      await tx.spontaneousQuestion.upsert({
        where: { questionId },
        create: { questionId, ...question.spontaneous },
        update: question.spontaneous,
      });
      break;
  }
}

async function syncSetQuestion(
  tx: Prisma.TransactionClient,
  setId: number,
  orderIndex: number,
  difficultyId: number,
  questionSeed: SeedQuestion,
) {
  const existingRelation = await tx.trainingSetQuestion.findFirst({
    where: { setId, orderIndex },
    include: {
      question: {
        select: { questionId: true, questionType: true },
      },
    },
  });

  let questionId: number;
  const canReuse =
    existingRelation !== null &&
    existingRelation.question.questionType === questionSeed.questionType &&
    (await canUpdateQuestion(tx, setId, existingRelation.question.questionId));

  if (canReuse && existingRelation) {
    questionId = existingRelation.question.questionId;
    await tx.question.update({
      where: { questionId },
      data: { difficultyId, deletedAt: null },
    });
  } else {
    const newQuestion = await tx.question.create({
      data: {
        questionType: questionSeed.questionType,
        difficultyId,
      },
      select: { questionId: true },
    });
    questionId = newQuestion.questionId;

    if (existingRelation) {
      await tx.trainingSetQuestion.delete({
        where: {
          setId_questionId: {
            setId,
            questionId: existingRelation.question.questionId,
          },
        },
      });
    }

    await tx.trainingSetQuestion.create({
      data: { setId, questionId, orderIndex },
    });
  }

  await syncQuestionDetails(tx, questionId, questionSeed);
}

async function syncTrainingSet(
  tx: Prisma.TransactionClient,
  setSeed: SeedTrainingSet,
  categoryId: number,
  difficultyId: number,
  difficultyIds: Map<number, number>,
) {
  const existingSet = setSeed.isStandardAssessment
    ? await tx.trainingSet.findFirst({
        where: { isStandardAssessment: true },
        orderBy: { setId: "asc" },
        select: { setId: true },
      })
    : ((await tx.trainingSet.findFirst({
        where: { title: setSeed.title, isStandardAssessment: false },
        orderBy: { setId: "asc" },
        select: { setId: true },
      })));
  const trainingSet = existingSet
    ? await tx.trainingSet.update({
        where: { setId: existingSet.setId },
        data: {
          title: setSeed.title,
          categoryId,
          difficultyId,
          isStandardAssessment: setSeed.isStandardAssessment,
          deletedAt: null,
        },
      })
    : await tx.trainingSet.create({
        data: {
          title: setSeed.title,
          categoryId,
          difficultyId,
          isStandardAssessment: setSeed.isStandardAssessment,
        },
      });

  for (const [index, question] of setSeed.questions.entries()) {
    const questionDifficultyId = difficultyIds.get(question.difficultyLevel);

    if (questionDifficultyId === undefined) {
      throw new Error(
        `Missing difficulty ${question.difficultyLevel} for "${setSeed.title}" question ${index + 1}.`,
      );
    }

    await syncSetQuestion(tx, trainingSet.setId, index + 1, questionDifficultyId, question);
  }

  await tx.trainingSetQuestion.deleteMany({
    where: { setId: trainingSet.setId, orderIndex: { gt: setSeed.questions.length } },
  });
}

async function seedTrainingSets() {
  const categoryIds = new Map<string, number>();
  const difficultyIds = new Map<number, number>();

  for (const categoryName of seedCategories) {
    const category = await ensureCategory(categoryName);
    categoryIds.set(categoryName, category.categoryId);
  }

  for (const level of seedDifficultyLevels) {
    const difficulty = await ensureDifficultyLevel(level);
    difficultyIds.set(level.difficultyLevel, difficulty.difficultyId);
  }

  for (const setSeed of [standardAssessmentSeed, ...trainingSetSeeds]) {
    const categoryId = categoryIds.get(setSeed.categoryName);
    const difficultyId = difficultyIds.get(setSeed.difficultyLevel);

    if (categoryId === undefined || difficultyId === undefined) {
      throw new Error(`Missing category or difficulty for seed set "${setSeed.title}".`);
    }

    await prisma.$transaction((tx) =>
      syncTrainingSet(tx, setSeed, categoryId, difficultyId, difficultyIds),
    );
  }
}

async function main() {
  await seedTrainingSets();
  console.info(`Seeded ${1 + trainingSetSeeds.length} assessment and training sets.`);
}

main()
  .catch((error: unknown) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
