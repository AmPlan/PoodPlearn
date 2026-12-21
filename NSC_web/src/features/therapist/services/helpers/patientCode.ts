import type { ApiPatientListResponse } from "../../types/therapist.types";
import { fetchPatientsApi } from "../api/patientsApi";

export function normalizePatientCode(value: string): string {
  return (value ?? "").trim().toUpperCase();
}

export function validatePatientCodeFormat(value: string): boolean {
  return /^HN\d{6}$/.test(normalizePatientCode(value));
}

export async function isPatientCodeUnique(
  value: string,
  currentId?: string,
): Promise<boolean> {
  const normalizedCode = normalizePatientCode(value);

  if (!normalizedCode) {
    return false;
  }

  const response = await fetchPatientsApi<ApiPatientListResponse>(
    `?search=${encodeURIComponent(normalizedCode)}`,
  );

  if (!response.success || !Array.isArray(response.data?.data)) {
    return true;
  }

  const exactMatches = response.data.data.filter(
    (patient) => patient.user?.account === normalizedCode,
  );

  if (exactMatches.length === 0) {
    return true;
  }

  if (!currentId) {
    return false;
  }

  return exactMatches.every(
    (patient) => String(patient.patientId) === String(currentId),
  );
}
