import { expect, test } from "@playwright/test";
import { mapDailyPlanResultToHttp } from "../src/lib/server/daily-plan/http-response";

test("maps a missing distinct-category pair to an atomic conflict response", () => {
  expect(mapDailyPlanResultToHttp({ kind: "conflict", reason: "NO_DISTINCT_PAIR" })).toEqual({
    status: 409,
    body: {
      error: "Unable to generate a daily plan with two distinct categories.",
    },
  });
});
