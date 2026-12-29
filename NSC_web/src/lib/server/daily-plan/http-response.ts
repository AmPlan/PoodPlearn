import "server-only";

import type { DailyPlanResult } from "./daily-plan";

export function mapDailyPlanResultToHttp(outcome: DailyPlanResult) {
  switch (outcome.kind) {
    case "created":
      return {
        status: 201,
        body: { message: "Daily training plan generated successfully.", data: outcome.data },
      };
    case "existing":
      return {
        status: 201,
        body: { message: "Daily training plan already exists for this date.", data: outcome.data },
      };
    case "conflict":
      return {
        status: 409,
        body: { error: "Unable to generate a daily plan with two distinct categories." },
      };
    case "not-found":
      return { status: 404, body: { error: outcome.message } };
    case "failure":
      return { status: 500, body: { error: outcome.message } };
  }
}
