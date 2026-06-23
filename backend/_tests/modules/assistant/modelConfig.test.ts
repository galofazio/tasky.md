import { afterEach, describe, expect, it } from "vitest";
import {
  getAssistantApiKey,
  getAssistantBaseUrl,
  getAssistantModelName,
  getAssistantProviderName,
  getAssistantTimeZone,
} from "../../../src/modules/assistant/modelConfig.js";

describe("assistant model config", () => {
  afterEach(() => {
    delete process.env.ASSISTANT_API_KEY;
    delete process.env.ASSISTANT_BASE_URL;
    delete process.env.ASSISTANT_MODEL;
    delete process.env.ASSISTANT_PROVIDER;
    delete process.env.USER_TIMEZONE;
  });

  it("uses LM Studio defaults", () => {
    expect(getAssistantProviderName()).toBe("lmstudio");
    expect(getAssistantBaseUrl()).toBe("http://localhost:1234/v1");
    expect(getAssistantModelName()).toBe("qwen3-coder-30b");
    expect(getAssistantApiKey()).toBe("lm-studio");
  });

  it("uses USER_TIMEZONE for local temporal resolution", () => {
    process.env.USER_TIMEZONE = "America/New_York";
    expect(getAssistantTimeZone()).toBe("America/New_York");
  });

  it("uses generic assistant config for LM Studio", () => {
    process.env.ASSISTANT_BASE_URL = "http://lm-studio.test/v1";
    process.env.ASSISTANT_MODEL = "local-model";
    process.env.ASSISTANT_API_KEY = "local-key";

    expect(getAssistantBaseUrl()).toBe("http://lm-studio.test/v1");
    expect(getAssistantModelName()).toBe("local-model");
    expect(getAssistantApiKey()).toBe("local-key");
  });

  it("uses generic assistant config for OpenAI", () => {
    process.env.ASSISTANT_PROVIDER = "openai";
    process.env.ASSISTANT_BASE_URL = "http://generic.test/v1";
    process.env.ASSISTANT_MODEL = "generic-model";
    process.env.ASSISTANT_API_KEY = "generic-key";

    expect(getAssistantProviderName()).toBe("openai");
    expect(getAssistantBaseUrl()).toBe("http://generic.test/v1");
    expect(getAssistantModelName()).toBe("generic-model");
    expect(getAssistantApiKey()).toBe("generic-key");
  });

  it("uses OpenAI defaults when only provider is selected", () => {
    process.env.ASSISTANT_PROVIDER = "openai";

    expect(getAssistantProviderName()).toBe("openai");
    expect(getAssistantBaseUrl()).toBeUndefined();
    expect(getAssistantModelName()).toBe("gpt-4.1-mini");
    expect(getAssistantApiKey()).toBeUndefined();
  });

  it("uses Anthropic defaults when only provider is selected", () => {
    process.env.ASSISTANT_PROVIDER = "anthropic";

    expect(getAssistantProviderName()).toBe("anthropic");
    expect(getAssistantBaseUrl()).toBeUndefined();
    expect(getAssistantModelName()).toBe("claude-sonnet-4-6");
    expect(getAssistantApiKey()).toBeUndefined();
  });
});
