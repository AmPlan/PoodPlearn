import { NextResponse } from "next/server";
import { z } from "zod";
import {
  calculateAssessmentCategoryScore,
  getAssessmentCategoryKey,
  resolveAssessmentCategories,
} from "@/lib/assessment/categories";
import { prisma } from "@/lib/infrastructure/prisma";
import { withAuth } from "@/server/auth";
import { checkPatientPermission } from "@/server/utils/patientUtils";

const createAssessmentBodySchema = z.object({
  patientId: z.number({ error: "patientId is required and must be a number." }).int().positive(),
  setId: z.number({ error: "setId must be a number when provided." }).int().positive().optional(),
});

const getQuerySchema = z.object({
  patientId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).default(10),
});

const errorResponse = (error: string, status: number) => NextResponse.json({ error }, { status });

export const GET = withAuth(["PATIENT", "THERAPIST"], async (req, session) => {
  try {
    const query = getQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) {
      return errorResponse(query.error.issues[0].message, 400);
    }
    const { patientId, limit } = query.data;

    if (patientId) {
      const permission = await checkPatientPermission(session, patientId);
      if (permission !== true) return permission;
    } else if (!["THERAPIST", "ADMIN"].includes(session.user.role ?? "")) {
      return errorResponse("patientId is required.", 400);
    }

    const assessments = await prisma.assessmentResult.findMany({
      // Prisma ignores a filter whose value is undefined.
      where: { patientId, endedAt: { not: null } },
      include: {
        trainingSet: true,
        patient: {
          select: { patientId: true, patientFirstName: true, patientLastName: true },
        },
        assessmentCategoryResults: {
          include: { category: true, recommendedDifficulty: true },
        },
      },
      orderBy: { endedAt: "desc" },
      take: limit,
    });

    return NextResponse.json({ message: "Assessments fetched successfully.", data: assessments });
  } catch (error) {
    console.error("Failed to fetch assessments:", error);
    return errorResponse("Unable to fetch assessments.", 500);
  }
});

export const POST = withAuth(["PATIENT", "THERAPIST"], async (req, session) => {
  try {
    const body = createAssessmentBodySchema.safeParse(await req.json().catch(() => null));
    if (!body.success) {
      return errorResponse(body.error.issues[0].message, 400);
    }
    const { patientId, setId } = body.data;

    const permission = await checkPatientPermission(session, patientId);
    if (permission !== true) return permission;

    const data = await prisma.$transaction((tx) => startAssessment(tx, patientId, setId));

    return NextResponse.json(
      { message: "Assessment started successfully.", data },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create assessment:", error);
    return errorResponse("Unable to create assessment.", 500);
  }
});

async function startAssessment(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  patientId: number,
  setId?: number,
) {
  const trainingSet = await tx.trainingSet.findFirst({
    // Without a setId, use the first standard assessment set.
    where: setId ? { setId } : { isStandardAssessment: true, deletedAt: null },
    orderBy: { setId: "asc" },
    select: {
      setId: true,
      difficultyLevel: { select: { difficultyLevel: true } },
      setQuestions: {
        select: {
          question: {
            select: {
              questionType: true,
              difficultyLevel: { select: { difficultyLevel: true } },
            },
          },
        },
      },
    },
  });
  if (!trainingSet) {
    throw new Error("Assessment training set not found.");
  }

  const categories = await resolveAssessmentCategories(tx);
  const questionsByCategory = new Map(
    categories.map((category) => [
      category.key,
      [] as Array<{ difficultyLevel: number; isCorrect: boolean }>,
    ]),
  );

  for (const { question } of trainingSet.setQuestions) {
    const key = getAssessmentCategoryKey(question.questionType);
    const bucket = key ? questionsByCategory.get(key) : undefined;
    if (!bucket) {
      throw new Error("Unsupported assessment question type.");
    }
    bucket.push({
      difficultyLevel:
        question.difficultyLevel?.difficultyLevel ?? trainingSet.difficultyLevel.difficultyLevel,
      isCorrect: false,
    });
  }

  const { assessmentCategoryResults: categoryResults, ...assessment } =
    await tx.assessmentResult.create({
      data: {
        patientId,
        setId: trainingSet.setId,
        assessmentCategoryResults: {
          createMany: {
            data: categories.map(({ categoryId, key }) => ({
              categoryId,
              totalScore: 0,
              maxScore: calculateAssessmentCategoryScore(questionsByCategory.get(key) ?? [])
                .maxScore,
              recommendedDifficultyId: null,
            })),
          },
        },
      },
      include: {
        assessmentCategoryResults: {
          include: { category: true },
          orderBy: { assessmentCategoryResultId: "asc" },
        },
      },
    });

  return { assessment, categoryResults };
}