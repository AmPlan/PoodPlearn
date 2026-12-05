import { expect, test } from "@playwright/test";
import { calculatePriorityScore } from "../src/lib/daily-plan/recommendation";

test("scores average percentages using the specified boundaries", () => {
  expect(calculatePriorityScore(49.99, 0, 7, 1)).toBe(3);
  expect(calculatePriorityScore(50, 0, 7, 1)).toBe(2);
  expect(calculatePriorityScore(74.99, 0, 7, 1)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 1)).toBe(0);
});

test("scores hints, response time, and trend using the specified boundaries", () => {
  expect(calculatePriorityScore(75, 0.99, 7, 1)).toBe(0);
  expect(calculatePriorityScore(75, 1, 7, 1)).toBe(1);
  expect(calculatePriorityScore(75, 2, 7, 1)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 1)).toBe(0);
  expect(calculatePriorityScore(75, 0, 7.01, 1)).toBe(1);
  expect(calculatePriorityScore(75, 0, 7, -0.01)).toBe(2);
  expect(calculatePriorityScore(75, 0, 7, 0)).toBe(1);
  expect(calculatePriorityScore(75, 0, 7, 0.01)).toBe(0);
});

test("does not include the latest score as a priority component", () => {
  expect(calculatePriorityScore(60, 0, 0, 1)).toBe(2);
});
