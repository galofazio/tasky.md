import { describe, expect, it } from "vitest";
import { settingsSchema } from "../../../src/modules/settings/settings.schema.js";
import { taskInputSchema } from "../../../src/modules/tasks/task.schema.js";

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

  it("rejects invalid recurrence in task input", () => {
    const givenTaskInput = givenTaskInputWithRecurrence("weekly(0,MO)");

    const whenTaskInputValidationRuns = whenParsingTaskInputThrows(givenTaskInput);

    thenTaskValidationThrows(whenTaskInputValidationRuns);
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
