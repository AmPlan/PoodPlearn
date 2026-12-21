import { NextResponse } from "next/server";
import {
  calculateAssessmentCategoryScore,
  getAssessmentCategoryKey,
  resolveAssessmentCategories,
} from "@/lib/assessmentCategories";
import { prisma } from "@/lib/prisma";
import { withAuth } from "@/server/auth";
import { checkPatientPermission } from "@/server/utils/patientUtils";
import { z } from "zod";

const createAssessmentBodySchema = z.object({
  patientId: z.number({ error: "patientId is required and must be a number." }).int().positive(),
  setId: z.number({ error: "setId must be a number when provided." }).int().positive().optional(),
});

const getQuerySchema = z.object({
  patientId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).default(10),
});

export const GET = withAuth(["PATIENT", "THERAPIST"], async (req, session) => {
  try {
    const parsed = getQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid query parameters." },
        { status: 400 },
      );
    }

    const { patientId, limit } = parsed.data;

    if (patientId) {
      const permissionError = await checkPatientPermission(session, patientId);
      if (permissionError instanceof NextResponse) {
        return permissionError;
      }
    } else if (!["THERAPIST", "ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "patientId is required." }, { status: 400 });
    }

    const assessments = await prisma.assessmentResult.findMany({
      where: {
        ...(patientId && { patientId }),
        endedAt: { not: null },
      },
      include: {
        trainingSet: true,
        patient: {
          select: {
            patientId: true,
            patientFirstName: true,
            patientLastName: true,
          },
        },
        assessmentCategoryResults: {
          include: {
            category: true,
            recommendedDifficulty: true,
          },
        },
      },
      orderBy: { endedAt: "desc" },
      take: limit,
    });

    return NextResponse.json(
      { message: "Assessments fetched successfully.", data: assessments },
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to fetch assessments:", error);
    return NextResponse.json({ error: "Unable to fetch assessments." }, { status: 500 });
  }
});

export const POST = withAuth(["PATIENT", "THERAPIST"], async (req, session) => {
  try {
    const parsedBody = createAssessmentBodySchema.safeParse(await req.json());
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid request body." },
        { status: 400 },
      );
    }

    const { patientId, setId } = parsedBody.data;

    const permission = await checkPatientPermission(session, patientId);
    if (permission !== true) {
      return permission;
    }

    const result = await prisma.$transaction(async (tx) => {
      const categories = await resolveAssessmentCategories(tx);
      const standardAssessmentSet =
        setId === undefined
          ? await tx.trainingSet.findFirst({
              where: { isStandardAssessment: true, deletedAt: null },
              orderBy: { setId: "asc" },
              select: { setId: true },
            })
          : null;
      const assessmentSetId = setId ?? standardAssessmentSet?.setId;

      if (assessmentSetId === undefined) {
        throw new Error("No standard assessment training set is configured.");
      }

      const assessment = await tx.assessmentResult.create({
        data: {
          patientId,
          setId: assessmentSetId,
        },
      });

      const trainingSet = await tx.trainingSet.findUnique({
        where: { setId: assessment.setId },
        select: {
          difficultyLevel: {
            select: { difficultyLevel: true },
          },
          setQuestions: {
            select: {
              question: {
                select: {
                  questionType: true,
                  difficultyLevel: {
                    select: { difficultyLevel: true },
                  },
                },
              },
            },
          },
        },
      });
      if (!trainingSet) {
        throw new Error("Assessment training set not found.");
      }

      const questionsByCategory = new Map(
        categories.map((category) => [
          category.key,
          [] as Array<{ difficultyLevel: number; isCorrect: boolean }>,
        ]),
      );
      for (const { question } of trainingSet.setQuestions) {
        const categoryKey = getAssessmentCategoryKey(question.questionType);
        const categoryQuestions = categoryKey ? questionsByCategory.get(categoryKey) : undefined;
        if (!categoryQuestions) {
          throw new Error("Unsupported assessment question type.");
        }

        categoryQuestions.push({
          difficultyLevel:
            question.difficultyLevel?.difficultyLevel ??
            trainingSet.difficultyLevel.difficultyLevel,
          isCorrect: false,
        });
      }

      await tx.assessmentCategoryResult.createMany({
        data: categories.map((category) => ({
          assessmentResultId: assessment.assessmentResultId,
          categoryId: category.categoryId,
          totalScore: 0,
          maxScore: calculateAssessmentCategoryScore(questionsByCategory.get(category.key) ?? [])
            .maxScore,
          recommendedDifficultyId: null,
        })),
      });

      const categoryResults = await tx.assessmentCategoryResult.findMany({
        where: { assessmentResultId: assessment.assessmentResultId },
        include: { category: true },
        orderBy: { assessmentCategoryResultId: "asc" },
      });

      return { assessment, categoryResults };
    });

    return NextResponse.json(
      {
        message: "Assessment started successfully.",
        data: result,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create assessment:", error);
    return NextResponse.json({ error: "Unable to create assessment." }, { status: 500 });
  }
});
