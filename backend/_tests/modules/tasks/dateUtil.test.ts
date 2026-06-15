import { describe, expect, it } from "vitest";
import { toLocalDateString } from "../../../src/modules/tasks/dateUtil.js";

describe("dateUtil", () => {
  it("formats a date into YYYY-MM-DD", () => {
    const givenDate = givenDateForFormatting();

    const whenDateIsFormatted = whenFormattingDate(givenDate);

    thenFormattedDateIsIsoLocal(whenDateIsFormatted, "2026-03-09");
  });
});

function givenDateForFormatting(): Date {
  return new Date(2026, 2, 9);
}

function whenFormattingDate(date: Date): string {
  return toLocalDateString(date);
}

function thenFormattedDateIsIsoLocal(actual: string, expected: string): void {
  expect(actual).toBe(expected);
}
