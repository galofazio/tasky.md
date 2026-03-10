import { afterEach, describe, expect, it } from "vitest";
import {
  getAssistantTimeZone,
  getOpenAiApiKey,
  getOpenAiModelName
} from "../../src/assistant/modelConfig.js";

describe("assistant model config", () => {
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
    delete process.env.USER_TIMEZONE;
  });

  it("uses gpt-4o-mini as default model", () => {
    expect(getOpenAiModelName()).toBe("gpt-4o-mini");
  });

  it("uses USER_TIMEZONE for local temporal resolution", () => {
    process.env.USER_TIMEZONE = "America/New_York";
    expect(getAssistantTimeZone()).toBe("America/New_York");
  });

  it("requires OPENAI_API_KEY", () => {
    expect(() => getOpenAiApiKey()).toThrow("OPENAI_API_KEY is required");
  });

  it("returns OPENAI_API_KEY when provided", () => {
    process.env.OPENAI_API_KEY = "test-key";
    expect(getOpenAiApiKey()).toBe("test-key");
  });
});
