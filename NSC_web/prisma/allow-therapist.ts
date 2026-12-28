import { isValidEmail } from "../src/lib/shared/utils/emailUtils";
import { prisma } from "../src/lib/infrastructure/prisma";

const emailArgumentIndex = process.argv.indexOf("--email");
const email = process.argv[emailArgumentIndex + 1]?.trim().toLowerCase();

async function main() {
  if (!email || !isValidEmail(email)) {
    throw new Error("Usage: auth:allow-therapist --email <email>");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      accounts: { select: { providerId: true } },
    },
  });

  if (
    existingUser &&
    (existingUser.accounts.length === 0 ||
      existingUser.accounts.some((account) => account.providerId !== "google"))
  ) {
    throw new Error(
      "A non-Google account already exists for this email. Resolve that account before enabling Google-only therapist access.",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.allowedGoogleEmail.upsert({
      where: { email },
      create: { id: crypto.randomUUID(), email },
      update: { disabled: false },
    });

    if (existingUser) {
      await tx.user.update({
        where: { id: existingUser.id },
        data: { role: "THERAPIST" },
      });

      await tx.therapist.upsert({
        where: { userId: existingUser.id },
        create: { userId: existingUser.id },
        update: {},
      });
    }
  });

  console.info(
    existingUser
      ? `Enabled Google-only therapist access for ${email}.`
      : `Allowed ${email} for Google sign-in. No user or password was created.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Failed to allow therapist Google email:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
