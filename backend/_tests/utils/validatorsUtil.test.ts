import { describe, expect, it } from "vitest";
import { settingsSchema, taskInputSchema } from "../../src/utils/validatorsUtil.js";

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

function whenParsingTaskInput(input: unknown) {
  return taskInputSchema.parse(input);
}

function whenValidatingSettings(input: unknown): () => unknown {
  return () => settingsSchema.parse(input);
}

function thenParsedTaskInputIsReturned(actualTitle: string, expectedTitle: string): void {
  expect(actualTitle).toBe(expectedTitle);
}

function thenSettingsValidationThrows(validate: () => unknown): void {
  expect(validate).toThrow();
}
