import { Gender, prisma } from '@/lib/prisma';

export type CustomCondition =
  | 'patientName'
  | 'patientLastName'
  | 'patientProvince'
  | 'patientGender'
  | 'patientOccupation'
  | 'patientBirthDay'
  | 'patientBirthMonth'
  | 'patientBirthYearBE';

type ResolverFunction = (patientId: number) => Promise<string | null>;

const thaiMonths = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const;

function normalizeText(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized || null;
}

function formatBirthDatePart(
  date: Date | null | undefined,
  part: 'day' | 'month' | 'yearBE',
): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;

  switch (part) {
    case 'day':
      return String(date.getUTCDate());
    case 'month':
      return thaiMonths[date.getUTCMonth()] ?? null;
    case 'yearBE':
      return String(date.getUTCFullYear() + 543);
  }
}

const conditionResolvers: Record<CustomCondition, ResolverFunction> = {
  patientName: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { patientFirstName: true },
    });
    return normalizeText(patient?.patientFirstName);
  },

  patientLastName: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { patientLastName: true },
    });
    return normalizeText(patient?.patientLastName);
  },

  patientProvince: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { province: true },
    });
    return normalizeText(patient?.province);
  },

  patientGender: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { gender: true },
    });

    switch (patient?.gender) {
      case Gender.MALE:
        return 'ผู้ชาย';
      case Gender.FEMALE:
        return 'ผู้หญิง';
      case Gender.OTHER:
        return 'อื่น ๆ';
      default:
        return null;
    }
  },

  patientOccupation: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { occupation: true },
    });
    return normalizeText(patient?.occupation);
  },

  patientBirthDay: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { dateOfBirth: true },
    });
    return formatBirthDatePart(patient?.dateOfBirth, 'day');
  },

  patientBirthMonth: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { dateOfBirth: true },
    });
    return formatBirthDatePart(patient?.dateOfBirth, 'month');
  },

  patientBirthYearBE: async (patientId: number) => {
    const patient = await prisma.patient.findUnique({
      where: { patientId },
      select: { dateOfBirth: true },
    });
    return formatBirthDatePart(patient?.dateOfBirth, 'yearBE');
  },
};

/**
 * Resolves a supported patient field into the expected answer for grading.
 */
export async function resolveCustomCondition(
  condition: string,
  patientId: number
): Promise<string | null> {
  if (!Object.hasOwn(conditionResolvers, condition)) {
    console.error(`Unsupported custom condition provided: ${condition}`);
    return null;
  }

  return conditionResolvers[condition as CustomCondition](patientId);
}
