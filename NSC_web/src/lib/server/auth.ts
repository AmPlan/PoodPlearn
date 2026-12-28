//import 'server-only'

import { betterAuth } from "better-auth/minimal";
import { username, admin } from "better-auth/plugins";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/infrastructure/prisma";
import { NextRequest, NextResponse } from "next/server";
import { nextCookies } from "better-auth/next-js";

import { headers } from 'next/headers';
import { withApiHandler } from './api-handler';

export const auth = betterAuth({
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const email = user.email.trim().toLowerCase();
          const allowedEmail = await prisma.allowedGoogleEmail.findUnique({
            where: { email },
          });

          if (!allowedEmail || allowedEmail.disabled) {
            return;
          }

          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: user.id },
              data: { role: "THERAPIST" },
            });

            await tx.therapist.upsert({
              where: { userId: user.id },
              create: { userId: user.id },
              update: {},
            });
          });
        },
      },
    },
    session: {
      create: {
        before: async (session, context) => {
          if (!context?.path.endsWith("/sign-in/email")) {
            return;
          }

          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { email: true, role: true },
          });

          if (!user) {
            return;
          }

          const allowedEmail = await prisma.allowedGoogleEmail.findUnique({
            where: { email: user.email.trim().toLowerCase() },
            select: { id: true },
          });

          if (user.role === "THERAPIST" || allowedEmail) {
            return false;
          }
        },
      },
    },
  },
  user: {
    validateUserInfo: async ({ user, source }) => {
      const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
      const allowedEmail = await prisma.allowedGoogleEmail.findUnique({
        where: { email },
      });

      const isGoogleOAuth = source.method === "oauth" && source.oauth?.providerId === "google";

      if (allowedEmail && !isGoogleOAuth) {
        return {
          error: "google_sign_in_required",
          errorDescription: "This account must sign in with Google.",
        };
      }

      if (isGoogleOAuth && (!allowedEmail || allowedEmail.disabled)) {
        return {
          error: "google_account_not_allowed",
          errorDescription: "This Google account is not allowed to sign in.",
        };
      }
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      disableImplicitLinking: true,
    },
  },
  session: {
    // Keep browser sessions short-lived, while refreshing them periodically
    // during active use.
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  rateLimit: process.env.NODE_ENV !== "production" ? undefined : {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  plugins: [
    username({
      displayUsername: false,
    }),
    admin({
      adminRoles: ["ADMIN"],
      defaultRole: "PATIENT",
    }),
    nextCookies(),
  ],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  advanced: {
    cookiePrefix: "poodPlearn",
    useSecureCookies: process.env.NODE_ENV === "production",
    disableOriginCheck: process.env.NODE_ENV !== "production",
    disableCSRFCheck: process.env.NODE_ENV !== "production",
    defaultCookieAttributes: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  },
});

export function handleAuthError(error: unknown, fallbackMessage = "Authentication failed") {
  const status = typeof (error as any)?.statusCode === "number" ? (error as any).statusCode : 500;

  const message: string =
    typeof (error as any)?.message === "string" ? (error as any).message : fallbackMessage;

  console.error(fallbackMessage + ": " + message);

  return NextResponse.json({ error: message.replaceAll("email", "account") }, { status });
}

export type AuthSession = typeof auth.$Infer.Session;

export function withAuth<TContext = unknown>(
  allowedRoles: string[],
  handler: (req: NextRequest, session: AuthSession, context: TContext) => Promise<NextResponse>
) {
  return withApiHandler( async (req: NextRequest, context: TContext) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    if (session.user.role !== "ADMIN" && !allowedRoles.includes(session.user.role || "")) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    // Pass the valid session to the actual route handler
    return handler(req, session, context);
  });
}
