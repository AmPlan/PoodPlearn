import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/infrastructure/prisma';
import { completeAssessmentScore } from '@/lib/server/assessment-score';
import { ScoreOperationError } from '@/lib/server/score-operation-error';
import { AuthSession, withAuth } from '@/server/auth';
import { checkPatientPermission } from '@/lib/server/utils/patientUtils';

type CompleteAssessmentContext = {
  params: { id: string } | Promise<{ id: string }>;
};

const assessmentResultIdSchema = z.coerce.number().int().positive();

export const POST = withAuth(['PATIENT', 'THERAPIST'], async (
  _req: NextRequest,
  session: AuthSession,
  context: CompleteAssessmentContext
) => {
  try {
    const params = await context.params;
    const parsedAssessmentResultId = assessmentResultIdSchema.safeParse(params.id);
    if (!parsedAssessmentResultId.success) {
      return NextResponse.json({ error: 'Invalid assessment ID.' }, { status: 400 });
    }
    const assessmentResultId = parsedAssessmentResultId.data;

    const assessment = await prisma.assessmentResult.findUnique({
      where: { assessmentResultId },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found.' }, { status: 404 });
    }

    if (assessment.endedAt) {
      return NextResponse.json(
        { error: 'Assessment is already completed.' },
        { status: 400 }
      );
    }

    const permission = await checkPatientPermission(session, assessment.patientId);
    if (permission !== true) {
      return permission;
    }

    const result = await completeAssessmentScore(assessmentResultId);

    return NextResponse.json(
      {
        message: 'Assessment completed successfully.',
        data: result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Failed to complete assessment:', error);
    if (error instanceof ScoreOperationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: 'Unable to complete assessment.' },
      { status: 500 }
    );
  }
});