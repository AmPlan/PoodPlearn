import 'server-only'

import { prisma } from "@/lib/infrastructure/prisma";
import { NextResponse } from "next/server";
import { Patient } from "../../../../generated/prisma/client";

type PatientAccessSession = {
	user: {
		id: string;
		role?: string | null;
	};
};

type PatientIdResult =
    | Patient 
	| NextResponse;

export function parsePatientId(raw: string): number | null {
  const patientId = Number(raw);
  return Number.isInteger(patientId) && patientId > 0 ? patientId : null;
}

export async function getPatient(
	userId: string,
	session: PatientAccessSession,
): Promise<PatientIdResult> {
	
    if (session.user.role !== "THERAPIST" && session.user.id !== userId) {
		return NextResponse.json({ error: "Forbidden." }, { status: 403 });
	}

	const patient = await prisma.patient.findUnique({
		where: { userId },
	});

	if (!patient) {
        return NextResponse.json({ error: "Patient not found." }, { status: 404 });
	}

	return patient;
}

export async function getPatientId(session: PatientAccessSession): Promise<number | undefined> {
    const patient = await prisma.patient.findUnique({
        where: { userId: session.user.id },
        select: { patientId: true }
    });

    return patient?.patientId
}
export async function checkPatientPermission(session: PatientAccessSession, PatientId: number): Promise<true | NextResponse>
export async function checkPatientPermission(session: PatientAccessSession, patient: Patient): Promise<true | NextResponse>
export async function checkPatientPermission(session: PatientAccessSession, PatientIdOrPatient: number | Patient): Promise<true | NextResponse>{
    const patientUser = typeof PatientIdOrPatient === "number" ? await prisma.patient.findUnique({
        where: { patientId: PatientIdOrPatient },
        select: { userId: true }
    }) : PatientIdOrPatient;

    if (!patientUser) {
        return NextResponse.json({ error: "Patient not found." }, { status: 404 });
    }
    if (
        patientUser.userId !== session.user.id &&
        session.user.role !== "THERAPIST" &&
        session.user.role !== "ADMIN"
    ) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    return true;
}