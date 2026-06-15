import { afterEach, describe, expect, it } from "vitest";
import {
  getAssistantApiKey,
  getAssistantBaseUrl,
  getAssistantModelName,
  getAssistantTimeZone,
} from "../../../src/modules/assistant/modelConfig.js";

describe("assistant model config", () => {
  afterEach(() => {
    delete process.env.LM_STUDIO_API_KEY;
    delete process.env.LM_STUDIO_BASE_URL;
    delete process.env.LM_STUDIO_MODEL;
    delete process.env.USER_TIMEZONE;
  });

  it("uses LM Studio defaults", () => {
    expect(getAssistantBaseUrl()).toBe("http://localhost:1234/v1");
    expect(getAssistantModelName()).toBe("qwen3-coder-30b");
    expect(getAssistantApiKey()).toBe("lm-studio");
  });

  it("uses USER_TIMEZONE for local temporal resolution", () => {
    process.env.USER_TIMEZONE = "America/New_York";
    expect(getAssistantTimeZone()).toBe("America/New_York");
  });

  it("uses configured LM Studio connection values", () => {
    process.env.LM_STUDIO_BASE_URL = "http://lm-studio.test/v1";
    process.env.LM_STUDIO_MODEL = "local-model";
    process.env.LM_STUDIO_API_KEY = "local-key";

    expect(getAssistantBaseUrl()).toBe("http://lm-studio.test/v1");
    expect(getAssistantModelName()).toBe("local-model");
    expect(getAssistantApiKey()).toBe("local-key");
  });
});
