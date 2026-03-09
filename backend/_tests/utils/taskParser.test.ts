import { describe, expect, it } from "vitest";
import { parseTaskLine } from "../../src/utils/taskParser.js";

describe("taskParser", () => {
  it("parses a pending task line", () => {
    const givenTaskLine = givenPendingTaskLine();

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    thenParsedTaskHasPendingStatus(whenTaskLineIsParsed?.status);
  });

  it("returns null for an invalid line", () => {
    const givenTaskLine = givenInvalidTaskLine();

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    thenParsedTaskIsNull(whenTaskLineIsParsed);
  });
});

function givenPendingTaskLine(): string {
  return "- [ ] date=2026-03-09 | title=Write tests | id=task_1";
}

function givenInvalidTaskLine(): string {
  return "not-a-task";
}

function whenParsingTaskLine(line: string) {
  return parseTaskLine(line);
}

function thenParsedTaskHasPendingStatus(status: string | undefined): void {
  expect(status).toBe("pending");
}

function thenParsedTaskIsNull(task: unknown): void {
  expect(task).toBeNull();
}
