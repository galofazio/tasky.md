import { describe, expect, it } from "vitest";
import { isValidTaskDate, isValidTaskTime, validateTaskInput } from "./taskValidation";

describe("task form validation", () => {
  it.each([
    ["2028-02-29", true],
    ["2026-02-29", false],
    ["2026-04-31", false],
    ["2026-4-01", false]
  ])("validates date %s", (date, expected) => {
    expect(isValidTaskDate(date)).toBe(expected);
  });

  it.each([
    ["00:00", true],
    ["23:59", true],
    ["24:00", false],
    ["9:30", false]
  ])("validates time %s", (time, expected) => {
    expect(isValidTaskTime(time)).toBe(expected);
  });

  it("rejects whitespace and invalid date/time combinations", () => {
    expect(validateTaskInput({ date: "2026-03-09", title: "   " })).toBe("Task title is required");
    expect(validateTaskInput({ date: "2026-02-30", title: "Task" })).toContain("valid date");
    expect(validateTaskInput({ date: "2026-03-09", title: "Task", time: "25:10" })).toContain("valid time");
  });

  it("accepts a valid combined form", () => {
    expect(
      validateTaskInput({
        date: "2028-02-29",
        title: " Review task ",
        time: "09:30",
        recurrence: "weekly(1,MO)"
      })
    ).toBeNull();
  });
});

