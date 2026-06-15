import { describe, expect, it } from "vitest";
import { calculateNextOccurrenceDate, parseRecurrenceString } from "../../../src/modules/tasks/recurrenceUtil.js";

describe("recurrenceUtil", () => {
  it("parses a valid daily recurrence", () => {
    const givenRecurrence = givenRecurrenceString("daily(3)");

    const whenRecurrenceIsParsed = whenParsingRecurrence(givenRecurrence);

    thenRuleIsParsedAs(whenRecurrenceIsParsed, { type: "daily", interval: 3 });
  });

  it("rejects invalid recurrence strings", () => {
    const givenRecurrence = givenRecurrenceString("weekly(0,MO)");

    const whenRecurrenceIsParsed = whenParsingRecurrence(givenRecurrence);

    thenRuleIsNull(whenRecurrenceIsParsed);
  });

  it("calculates next date for weekly same weekday recurrence", () => {
    const givenDate = givenDateString("2026-03-09");
    const givenRecurrence = givenRecurrenceString("weekly(2)");

    const whenNextDateIsCalculated = whenCalculatingNextDate(givenDate, givenRecurrence);

    thenNextDateIs(whenNextDateIsCalculated, "2026-03-23");
  });

  it("calculates next date for weekly recurrence with custom weekdays", () => {
    const givenDate = givenDateString("2026-03-09");
    const givenRecurrence = givenRecurrenceString("weekly(1,MO,SA)");

    const whenNextDateIsCalculated = whenCalculatingNextDate(givenDate, givenRecurrence);

    thenNextDateIs(whenNextDateIsCalculated, "2026-03-14");
  });

  it("calculates next date for multi-week recurrence with custom weekdays", () => {
    const givenDate = givenDateString("2026-03-14");
    const givenRecurrence = givenRecurrenceString("weekly(2,MO,SA)");

    const whenNextDateIsCalculated = whenCalculatingNextDate(givenDate, givenRecurrence);

    thenNextDateIs(whenNextDateIsCalculated, "2026-03-23");
  });

  it("clamps monthly recurrence on short months", () => {
    const givenDate = givenDateString("2026-01-31");
    const givenRecurrence = givenRecurrenceString("monthly(1)");

    const whenNextDateIsCalculated = whenCalculatingNextDate(givenDate, givenRecurrence);

    thenNextDateIs(whenNextDateIsCalculated, "2026-02-28");
  });

  it("handles leap-day yearly recurrence", () => {
    const givenDate = givenDateString("2024-02-29");
    const givenRecurrence = givenRecurrenceString("yearly(1)");

    const whenNextDateIsCalculated = whenCalculatingNextDate(givenDate, givenRecurrence);

    thenNextDateIs(whenNextDateIsCalculated, "2025-02-28");
  });
});

function givenRecurrenceString(value: string): string {
  return value;
}

function givenDateString(value: string): string {
  return value;
}

function whenParsingRecurrence(value: string) {
  return parseRecurrenceString(value);
}

function whenCalculatingNextDate(date: string, recurrence: string): string | null {
  return calculateNextOccurrenceDate(date, recurrence);
}

function thenRuleIsParsedAs(actual: ReturnType<typeof parseRecurrenceString>, expected: { type: string; interval: number }): void {
  expect(actual).toMatchObject(expected);
}

function thenRuleIsNull(actual: ReturnType<typeof parseRecurrenceString>): void {
  expect(actual).toBeNull();
}

function thenNextDateIs(actual: string | null, expected: string): void {
  expect(actual).toBe(expected);
}
