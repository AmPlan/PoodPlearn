import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/infrastructure/prisma';
import { completeSessionScore } from '@/lib/server/session-score';
import { ScoreOperationError } from '@/lib/server/score-operation-error';
import { AuthSession, withAuth } from '@/server/auth';
import { checkPatientPermission } from '@/lib/server/utils/patientUtils';

// ---------------------------------------------------------------------------
// Types & validation
// ---------------------------------------------------------------------------

type CompleteSessionContext = {
  params: { id: string } | Promise<{ id: string }>;
};

const sessionIdSchema = z.coerce.number().int().positive();

const completeSessionBodySchema = z.object({
  dailyPlanScheduleId: z.number().int().positive().optional(),
});

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const jsonError = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export const POST = withAuth(
  ['PATIENT', 'THERAPIST'],
  async (req: NextRequest, session: AuthSession, context: CompleteSessionContext) => {
    try {
      // 1. Validate input
      const { id } = await context.params;
      const parsedSessionId = sessionIdSchema.safeParse(id);
      if (!parsedSessionId.success) {
        return jsonError('Invalid session ID.', 400);
      }
      const sessionId = parsedSessionId.data;

      const rawBody = req.body === null ? {} : await req.json();
      const parsedBody = completeSessionBodySchema.safeParse(rawBody);
      if (!parsedBody.success) {
        return jsonError(parsedBody.error.issues[0]?.message ?? 'Invalid request body.', 400);
      }
      const { dailyPlanScheduleId } = parsedBody.data;

      // 2. Make sure the session exists and the caller may touch this patient
      const sessionResult = await prisma.sessionResult.findUnique({ where: { sessionId } });
      if (!sessionResult) {
        return jsonError('Session not found.', 404);
      }
      const { patientId } = sessionResult;

      const permission = await checkPatientPermission(session, patientId);
      if (permission !== true) {
        return permission;
      }

      const result = await completeSessionScore({
        sessionId,
        patientId,
        dailyPlanScheduleId,
      });

      return NextResponse.json(
        { message: 'Session completed successfully.', data: result },
        { status: 200 }
      );
    } catch (error) {
      console.error('Failed to complete session:', error);
      if (error instanceof ScoreOperationError) {
        return jsonError(error.message, error.status);
      }
      return jsonError('Unable to complete session.', 500);
    }
  }
);