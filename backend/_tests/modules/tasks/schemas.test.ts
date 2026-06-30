import { describe, expect, it } from "vitest";
import { settingsSchema } from "../../../src/modules/settings/settings.schema.js";
import { dayQuerySchema, taskInputSchema, tasksQuerySchema } from "../../../src/modules/tasks/task.schema.js";

describe("validatorsUtil", () => {
  it("validates task input", () => {
    const givenTaskInput = givenValidTaskInput();

    const whenTaskInputIsParsed = whenParsingTaskInput(givenTaskInput);

    thenParsedTaskInputIsReturned(whenTaskInputIsParsed.title, "Write tests");
  });

  it("rejects invalid settings", () => {
    const givenInvalidSettings = givenInvalidSettingsInput();

    const whenSettingsValidationRuns = whenValidatingSettings(givenInvalidSettings);

    thenSettingsValidationThrows(whenSettingsValidationRuns);
  });

  it("rejects malformed accent colors", () => {
    expect(() => settingsSchema.parse({
      vaultPath: "vault",
      colorMode: "light",
      accentColor: "green",
      assistant: { provider: "lmstudio", model: "qwen3-coder-30b", apiKey: "lm-studio" },
      tags: []
    })).toThrow();
  });

  it("rejects invalid recurrence in task input", () => {
    const givenTaskInput = givenTaskInputWithRecurrence("weekly(0,MO)");

    const whenTaskInputValidationRuns = whenParsingTaskInputThrows(givenTaskInput);

    thenTaskValidationThrows(whenTaskInputValidationRuns);
  });

  it.each(["2026-02-29", "2026-13-01", "2026-04-31", "09-03-2026"])(
    "rejects invalid calendar date %s",
    (date) => {
      expect(() => taskInputSchema.parse({ date, title: "Write tests" })).toThrow();
      expect(() => dayQuerySchema.parse({ date })).toThrow();
    }
  );

  it("accepts leap dates and trims task text", () => {
    const result = taskInputSchema.parse({
      date: "2028-02-29",
      title: "  Write tests  ",
      time: "23:59",
      description: "  Focused coverage  "
    });

    expect(result).toMatchObject({
      date: "2028-02-29",
      title: "Write tests",
      time: "23:59",
      description: "Focused coverage"
    });
  });

  it.each(["24:00", "12:60", "9:30", "noon"])("rejects invalid time %s", (time) => {
    expect(() => taskInputSchema.parse({ date: "2026-03-09", title: "Write tests", time })).toThrow();
  });

  it("rejects whitespace-only required and optional text", () => {
    expect(() => taskInputSchema.parse({ date: "2026-03-09", title: "   " })).toThrow();
    expect(() =>
      taskInputSchema.parse({ date: "2026-03-09", title: "Write tests", description: "   " })
    ).toThrow();
  });

  it("validates combinable task query parameters", () => {
    expect(tasksQuerySchema.parse({ status: ["pending", "archived"], priority: "high", year: "2026", month: "6" })).toMatchObject({
      status: ["pending", "archived"], priority: ["high"], year: 2026, month: 6
    });
    expect(() => tasksQuerySchema.parse({ date: "2026-06-27", year: "2026" })).toThrow();
    expect(() => tasksQuerySchema.parse({ month: "6" })).toThrow();
  });
});

function givenValidTaskInput() {
  return {
    date: "2026-03-09",
    title: "Write tests"
  };
}

function givenInvalidSettingsInput() {
  return {
    vaultPath: "",
    colorMode: "light",
    tags: []
  };
}

function givenTaskInputWithRecurrence(recurrence: string) {
  return {
    date: "2026-03-09",
    title: "Write tests",
    recurrence
  };
}

function whenParsingTaskInput(input: unknown) {
  return taskInputSchema.parse(input);
}

function whenValidatingSettings(input: unknown): () => unknown {
  return () => settingsSchema.parse(input);
}

function whenParsingTaskInputThrows(input: unknown): () => unknown {
  return () => taskInputSchema.parse(input);
}

function thenParsedTaskInputIsReturned(actualTitle: string, expectedTitle: string): void {
  expect(actualTitle).toBe(expectedTitle);
}

function thenSettingsValidationThrows(validate: () => unknown): void {
  expect(validate).toThrow();
}

function thenTaskValidationThrows(validate: () => unknown): void {
  expect(validate).toThrow();
}
