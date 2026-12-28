import { NextRequest, NextResponse } from 'next/server';

import { prisma } from '@/lib/infrastructure/prisma';
import { submitAnswer } from '@/lib/assessment/grader';
import { saveSessionAnswer } from '@/lib/server/session-score';
import { ScoreOperationError } from '@/lib/server/score-operation-error';
import { AudioServiceError } from '@/lib/audio/whisperClient';
import { AuthSession, withAuth } from '@/server/auth';
import { checkPatientPermission } from '@/lib/server/utils/patientUtils';

interface SessionInput {
  questionId: number;
  responseTime: number;
  voiceFile?: File;
  answerText?: string;
  hintsUsed: number;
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
    const sessionId = Number(id);

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return NextResponse.json({ error: 'Invalid session ID.' }, { status: 400 });
    }

    // --- 3. Fetch Session & Authorize ---
    const sessionResult = await prisma.sessionResult.findUnique({
      where: { sessionId },
    });

    if (!sessionResult) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404 });
    }

    const permission = await checkPatientPermission(session, sessionResult.patientId);
    if (permission !== true) {
      return permission;
    }

    // --- 4. Parse & Group Form Data ---
    const formData = await req.formData();
    const voiceFileRaw = formData.get('voiceFile');
    const answerBooleanRaw = formData.get('answerBoolean') as string | null;
    const answerTextRaw = formData.get('answerText')?.toString();

    const inputData: SessionInput = {
      questionId: Number(formData.get('questionId')),
      responseTime: Number(formData.get('responseTime')),
      hintsUsed: Number(formData.get('hintsUsed')) || 0,
      voiceFile: voiceFileRaw instanceof File ? voiceFileRaw : undefined,
      answerText: answerTextRaw?.trim() ? answerTextRaw.trim() : undefined,
      answerImageUrl: formData.get('answerImageUrl')?.toString() || undefined,
      answerBoolean: answerBooleanRaw === 'true' ? true : answerBooleanRaw === 'false' ? false : undefined,
    };

    if (!Number.isInteger(inputData.questionId) || inputData.questionId <= 0) {
      return NextResponse.json({ error: 'A valid questionId is required.' }, { status: 400 });
    }

    if (!Number.isFinite(inputData.responseTime) || inputData.responseTime < 0) {
      return NextResponse.json({ error: 'A valid responseTime is required.' }, { status: 400 });
    }

    // Only accept questions that belong to the training set assigned to the
    // currently active category of this session.
    const activeCategory = await prisma.sessionCategoryResult.findFirst({
      where: { sessionId, endedAt: null },
      orderBy: { sessionCategoryId: 'desc' },
      include: { trainingSet: { select: { setQuestions: { select: { questionId: true } } } } },
    });

    if (!activeCategory) {
      return NextResponse.json(
        { error: 'Active session category not found for this session.' },
        { status: 400 }
      );
    }

    if (!activeCategory.trainingSet.setQuestions.some((item) => item.questionId === inputData.questionId)) {
      return NextResponse.json(
        { error: 'Question does not belong to the active session training set.' },
        { status: 400 }
      );
    }

    // --- 5. Submit the Answer to Grader (primary, authoritative result) ---
    const submitResult = await submitAnswer({
      questionId: inputData.questionId,
      audio: inputData.voiceFile,
      hintsUsed: inputData.hintsUsed,
      answerImageUrl: inputData.answerImageUrl,
      answerBoolean: inputData.answerBoolean,
      answerText: inputData.answerText,
    }, sessionResult.patientId);

    // --- 6. Save the Primary (Scored) Result to Database ---
    const savedItem = await saveSessionAnswer({
      sessionId,
      questionId: inputData.questionId,
      responseTime: inputData.responseTime,
      hintsUsed: inputData.hintsUsed,
      asrText: submitResult.asrText,
      score: submitResult.score,
      correctness: submitResult.correctness,
      answerImageUrl: inputData.answerImageUrl,
      answerBoolean: submitResult.answerBoolean ?? inputData.answerBoolean,
    });

    // --- 7. Schedule Comparison Grading for AFTER the Response is Sent ---
    // Pure logging for later analysis: doesn't touch the primary score/session
    // item saved above, doesn't affect the client response, and its failure
    // must not affect the primary grading flow (already saved and returned).
    //after(async () => {
    //  try {
    //    const compareResult = await submitAnswerWithComparison({
    //      questionId: inputData.questionId,
    //      audio: inputData.voiceFile,
    //      hintsUsed: inputData.hintsUsed,
    //      answerImageUrl: inputData.answerImageUrl,
    //      answerBoolean: inputData.answerBoolean,
    //      answerText: inputData.answerText,
    //    }, sessionResult.patientId);
//
    //    const modelsToLog: Array<{
    //      text: string;
    //      modelUsed: string;
    //      isCorrect: boolean;
    //      correctness: number;
    //      score: number;
    //      audioFileName?: string;
    //    }> = [];
//
    //    if (compareResult.model1) modelsToLog.push({ ...compareResult.model1, audioFileName: compareResult.audioFileName });
    //    if (compareResult.model2) modelsToLog.push({ ...compareResult.model2, audioFileName: compareResult.audioFileName });
//
    //    if (modelsToLog.length === 0) {
    //      return;
    //    }
//
    //    await prisma.$transaction(async (tx) => {
    //      const cat = await tx.sessionCategoryResult.findFirst({
    //        where: {
    //          sessionId: sessionId,
    //          endedAt: null,
    //        },
    //        orderBy: {
    //          sessionCategoryId: 'desc',
    //        },
    //      });
//
    //      if (!cat) {
    //        throw new Error('Active session category not found for this session.');
    //      }
//
    //      for (const modelResult of modelsToLog) {
    //        await tx.sessionItemResult.create({
    //          data: {
    //            sessionCategoryId: cat.sessionCategoryId,
    //            questionId: inputData.questionId,
    //            asrText: modelResult.text ?? null,
    //            hintsUsed: inputData.hintsUsed,
    //            score: modelResult.score,
    //            responseTime: inputData.responseTime,
    //            correctness: modelResult.correctness,
    //            answerImageUrl: inputData.answerImageUrl ?? null,
    //            answerBoolean: inputData.answerBoolean,
    //            sttModel: modelResult.modelUsed ?? null,
    //            audioFileName: modelResult.audioFileName ?? null,
    //          },
    //        });
    //      }
    //    });
    //  } catch (comparisonError) {
    //    // Comparison logging is best-effort; nothing to return to a client
    //    // that's already gone, just log for observability.
    //    console.error('Comparison grading failed (non-fatal, post-response):', comparisonError);
    //  }
    //});

    // --- 8. Return Success Immediately with Explicit Grading Results ---
    // The response goes out now; the comparison-grading block above runs after.
    return NextResponse.json(
      {
        message: 'Session answer recorded.',
        isCorrect: submitResult.isCorrect,
        score: submitResult.score,
        correctness: submitResult.correctness,
        data: savedItem,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Failed to record session item:', error);

    if (error instanceof AudioServiceError) {
      return NextResponse.json(
        { error: error.message, code: 'AUDIO_SERVICE_ERROR', service: error.service },
        { status: 502 }
      );
    }

    // Catch specific logic errors thrown inside the transaction
    if (error instanceof Error && error.message === 'Question 0 not found.') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (error instanceof ScoreOperationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json(
      { error: 'Unable to record session answer.' },
      { status: 500 }
    );
  }
});
