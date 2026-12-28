import "dotenv/config";
import { auth } from "../src/lib/server/auth";
import { emailDomain } from "../src/lib/shared/utils/emailUtils";
import { prisma } from "../src/lib/infrastructure/prisma";

const account = "HN000001";
const password = "12345678";

async function createTestPatient() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to create a test patient in production.");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set before creating the test patient.");
  }
  if (!password || password.length < 8 || password.length > 128) {
    throw new Error("Set TEST_PATIENT_PASSWORD to a password between 8 and 128 characters.");
  }

  const email = `${account.toLowerCase()}${emailDomain}`;
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    const existingPatient = await prisma.patient.findUnique({
      where: { userId: existingUser.id },
      select: { patientId: true },
    });

    if (existingPatient) {
      console.info(`Test patient ${account} already exists (patientId ${existingPatient.patientId}).`);
      return;
    }

    throw new Error(`Account ${account} exists without a patient profile; refusing to modify it.`);
  }

  const { user } = await auth.api.signUpEmail({
    body: {
      name: account.toLowerCase(),
      email,
      password,
    },
    headers: new Headers(),
  });

  try {
    const patient = await prisma.patient.create({
      data: {
        userId: user.id,
        patientFirstName: "ทดสอบ",
        patientLastName: "ผู้ป่วย",
        gender: "MALE",
        dateOfBirth: new Date("1950-01-01T00:00:00.000Z"),
        occupation: "ทดสอบ",
        province: "กรุงเทพมหานคร",
        note: "บัญชีสำหรับทดสอบระบบ",
        caregiverFirstName: "ผู้ดูแล",
        caregiverLastName: "ทดสอบ",
        caregiverRelationship: "บุตร",
        caregiverTelephone: "0812345678",
        familyStatus: "มีครอบครัว",
        householdMembersCount: 1,
        childrenCount: 0,
        postcode: "10100",
      },
      select: { patientId: true },
    });

    console.info(`Created test patient ${account} (patientId ${patient.patientId}).`);
  } catch (error) {
    try {
      await prisma.user.delete({ where: { id: user.id } });
    } catch (cleanupError) {
      console.error(`Failed to clean up the new account ${account}.`, cleanupError);
    }
    throw error;
  }
}

try {
  await createTestPatient();
} catch (error) {
  console.error("Could not create the test patient.", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
