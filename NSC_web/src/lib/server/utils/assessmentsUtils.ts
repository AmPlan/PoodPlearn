import 'server-only'

import { prisma } from "@/lib/infrastructure/prisma";

export async function hasFinishedAssessment(patientId : number) {
    const finishedAssessmentCount = await prisma.assessmentResult.count({
        where: {
            patientId: patientId,
            endedAt: { not: null },
        },
    });

    return finishedAssessmentCount > 0;
}