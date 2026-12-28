import { NextRequest, NextResponse } from 'next/server';

import { getAssessmentCategoryKey } from '@/lib/assessment/categories';
import { prisma } from '@/lib/infrastructure/prisma';
import { verifyAnswer } from '@/lib/assessment/grader';
import { saveAssessmentAnswer } from '@/lib/server/assessment-score';
import { ScoreOperationError } from '@/lib/server/score-operation-error';
import { AudioServiceError } from '@/lib/audio/whisperClient';
import { AuthSession, withAuth } from '@/server/auth';
import { checkPatientPermission } from '@/lib/server/utils/patientUtils';

interface AssessmentInput {
  questionId: number;
  responseTime: number;
  voiceFile?: File;
  answerImageUrl?: string;
  answerBoolean?: boolean;
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const POST = withAuth(['PATIENT', 'THERAPIST'], async (
  req: NextRequest,
  session: AuthSession,
  { params }: RouteContext
) => {
  try {
    // --- 2. Validate URL Parameters ---
    const { id } = await params;
    const assessmentResultId = Number(id);

    if (!Number.isInteger(assessmentResultId) || assessmentResultId <= 0) {
      return NextResponse.json({ error: 'Invalid assessment ID.' }, { status: 400 });
    }

    // --- 3. Fetch Assessment & Authorize ---
    const assessment = await prisma.assessmentResult.findUnique({
      where: { assessmentResultId },
      select: { patientId: true, endedAt: true, setId: true },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found.' }, { status: 404 });
    }
    if (assessment.endedAt) {
      return NextResponse.json({ error: 'Assessment is already completed.' }, { status: 400 });
    }
    const permission = await checkPatientPermission(session, assessment.patientId);
    if (permission !== true) {
      return permission;
    }

    // --- 4. Parse & Group Form Data into a Clean Object ---
    const formData = await req.formData();
    const voiceFileRaw = formData.get('voiceFile');
    const answerBooleanRaw = formData.get('answerBoolean') as string | boolean | null;

    const inputData: AssessmentInput = {
      questionId: Number(formData.get('questionId')),
      responseTime: Number(formData.get('responseTime')),
      voiceFile: voiceFileRaw instanceof File ? voiceFileRaw : undefined,
      answerImageUrl: formData.get('answerImageUrl')?.toString() || undefined,
      answerBoolean: answerBooleanRaw === 'true' ? true : answerBooleanRaw === 'false' ? false : undefined,
    };

    if (!Number.isInteger(inputData.questionId) || inputData.questionId <= 0) {
      return NextResponse.json({ error: 'A valid questionId is required.' }, { status: 400 });
    }

    if (!Number.isFinite(inputData.responseTime) || inputData.responseTime < 0) {
      return NextResponse.json({ error: 'A valid responseTime is required.' }, { status: 400 });
    }

    const questionInAssessmentSet = await prisma.trainingSetQuestion.findUnique({
      where: {
        setId_questionId: {
          setId: assessment.setId,
          questionId: inputData.questionId,
        },
      },
      select: { questionId: true },
    });

    if (!questionInAssessmentSet) {
      return NextResponse.json(
        { error: 'Question does not belong to the assessment training set.' },
        { status: 400 }
      );
    }

    // --- 5. Grade the Answer (primary, authoritative result) ---
    const verifyResult = await verifyAnswer({
      questionId: inputData.questionId,
      audio: inputData.voiceFile,
      answerImageUrl: inputData.answerImageUrl,
      answerBoolean: inputData.answerBoolean,
    }, assessment.patientId);

    const question = await prisma.question.findUnique({
      where: { questionId: inputData.questionId },
      include: { trainingSets: { select: { setId: true } } },
    });

    if (!question) {
      return NextResponse.json({ error: 'Question not found.' }, { status: 404 });
    }

    const categoryKey = getAssessmentCategoryKey(question.questionType);

    if (!categoryKey) {
      return NextResponse.json({ error: 'Unsupported assessment question type.' }, { status: 400 });
    }

    const matchingTrainingSet = question.trainingSets.find((relation) => relation.setId === assessment.setId);

    if (!matchingTrainingSet) {
      return NextResponse.json({ error: 'Training set not found for question.' }, { status: 400 });
    }

    // --- 6. Save the Primary (Scored) Result to Database ---
    const result = await saveAssessmentAnswer({
      assessmentResultId,
      setId: assessment.setId,
      questionId: inputData.questionId,
      responseTime: inputData.responseTime,
      answerImageUrl: inputData.answerImageUrl,
      answerBoolean: inputData.answerBoolean,
      verifyResult,
    });

    return NextResponse.json(
      {
        message: 'Assessment answer recorded.',
        data: result.item,
      },
      { status: result.created ? 201 : 200 }
    );

  } catch (error) {
    console.error('Failed to record assessment item:', error);
    if (error instanceof ScoreOperationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof AudioServiceError) {
      return NextResponse.json(
        { error: error.message, code: 'AUDIO_SERVICE_ERROR', service: error.service },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to record assessment answer.' },
      { status: 500 }
    );
  }
});
