import assert from "node:assert/strict";
import test from "node:test";

import { daysToGoLabel, daysUntilConington, newYorkCalendarDay } from "./con-countdown.ts";

/** Noon on a New York calendar day, in both EST and EDT. */
function noonInNewYork(year: number, month: number, day: number): number {
  const ms = Date.UTC(year, month - 1, day, 17, 0, 0);
  const got = newYorkCalendarDay(ms);
  assert.deepEqual(got, { year, month, day });
  return ms;
}

test("days to go is singular only when exactly one New York day remains", () => {
  const two = daysUntilConington(noonInNewYork(2027, 10, 6));
  const one = daysUntilConington(noonInNewYork(2027, 10, 7));
  const zero = daysUntilConington(noonInNewYork(2027, 10, 8));
  const winter = daysUntilConington(noonInNewYork(2027, 1, 14));

  assert.equal(two, 2);
  assert.equal(one, 1);
  assert.equal(zero, 0);
  assert.ok(winter > 2);

  assert.equal(daysToGoLabel(two), "Days to go");
  assert.equal(daysToGoLabel(one), "Day to go");
  assert.equal(daysToGoLabel(zero), "Days to go");
  assert.equal(daysToGoLabel(winter), "Days to go");
  assert.equal(daysToGoLabel(328), "Days to go");
});
