import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseLocalDate, startOfDay } from "@/lib/shared/utils/date-utils";
import { generateDailyPlan } from "@/server/daily-plan/daily-plan";
import { mapDailyPlanResultToHttp } from "@/server/daily-plan/http-response";
import { createDailyPlanScheduleReader } from "@/server/daily-plan/schedule-reader";
import { createPrismaDailyPlanScheduleDataSource } from "@/server/daily-plan/schedule-reader-prisma";
import { prisma } from "@/lib/infrastructure/prisma";
import { checkPatientPermission, parsePatientId } from "@/lib/server/utils/patientUtils";
import { AuthSession, withAuth } from "@/server/auth";

type DailyPlanContext = {
  params: { patientId: string } | Promise<{ patientId: string }>;
};

const dateQuerySchema = z.object({
  date: z.iso.date({ error: "Date must be a valid date in YYYY-MM-DD format." }).optional(),
});

const jsonError = (error: string, status: number) => NextResponse.json({ error }, { status });

const scheduleReader = createDailyPlanScheduleReader(createPrismaDailyPlanScheduleDataSource(prisma));

/** Shared setup for both handlers: patient ID, permission, date and error handling. */
function dailyPlanRoute(
  failureMessage: string,
  handler: (patientId: number, targetDate: Date) => Promise<NextResponse>,
) {
  return withAuth(
    ["PATIENT", "THERAPIST"],
    async (req: NextRequest, session: AuthSession, context: DailyPlanContext) => {
      try {
        const patientId = parsePatientId((await context.params).patientId);
        if (patientId === null) return jsonError("Invalid patientId.", 400);

        const permission = await checkPatientPermission(session, patientId);
        if (permission !== true) return permission;

        const query = dateQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
        if (!query.success) return jsonError(query.error.issues[0].message, 400);

        const { date } = query.data;
        return await handler(patientId, startOfDay(date ? parseLocalDate(date) : new Date()));
      } catch (error) {
        console.error(failureMessage, error);
        return jsonError(failureMessage, 500);
      }
    },
  );
}

export const GET = dailyPlanRoute("Unable to fetch daily plans.", async (patientId, targetDate) => {
  return NextResponse.json({ data: await scheduleReader.readDailyPlans(patientId, targetDate) });
});

export const POST = dailyPlanRoute(
  "Unable to generate daily training plan.",
  async (patientId, targetDate) => {
    const result = await generateDailyPlan({ patientId, targetDate }, prisma);
    const response = mapDailyPlanResultToHttp(result);
    return NextResponse.json(response.body, { status: response.status });
  },
);
