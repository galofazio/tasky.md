import { describe, expect, it } from "vitest";
import { parseTaskLine } from "../../../src/modules/tasks/taskParser.js";

describe("taskParser", () => {
  it("parses a pending task line", () => {
    const givenTaskLine = givenPendingTaskLine();

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    thenParsedTaskHasPendingStatus(whenTaskLineIsParsed?.status);
  });

  it("parses checkbox status and key-value fields", () => {
    const givenTaskLine =
      "- [ ] date=2026-03-11 | status=pending | order=4 | title=Go to the market | time=00:00 | description=Quick stop | recurrence=weekly(1,WE) | location=Supermarket | tag=Errands | notePath=Areas/Errands.md | id=task_1772832017411_ol4kk1";

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    expect(whenTaskLineIsParsed).toMatchObject({
      date: "2026-03-11",
      status: "pending",
      order: 4,
      title: "Go to the market",
      time: "00:00",
      description: "Quick stop",
      recurrence: "weekly(1,WE)",
      location: "Supermarket",
      tag: "Errands",
      notePath: "Areas/Errands.md",
      id: "task_1772832017411_ol4kk1"
    });
  });

  it("forces completed status from checkbox", () => {
    const givenTaskLine = "- [x] date=2026-03-11 | status=pending | title=Done task | id=task_done_1";

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    expect(whenTaskLineIsParsed?.status).toBe("completed");
  });

  it("maps tags field alias into tag", () => {
    const givenTaskLine = "- [ ] date=2026-03-11 | title=Read docs | tags=Work, Learning | id=task_alias_1";

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    expect(whenTaskLineIsParsed?.tag).toBe("Work, Learning");
  });

  it("returns null for an invalid line", () => {
    const givenTaskLine = givenInvalidTaskLine();

    const whenTaskLineIsParsed = whenParsingTaskLine(givenTaskLine);

    thenParsedTaskIsNull(whenTaskLineIsParsed);
  });

  it("parses priority and defaults missing priority to medium", () => {
    expect(parseTaskLine("- [ ] date=2026-03-11 | priority=high | title=Urgent | id=task_high")?.priority).toBe("high");
    expect(parseTaskLine(givenPendingTaskLine())?.priority).toBe("medium");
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
