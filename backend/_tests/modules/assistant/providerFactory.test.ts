import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/modules/assistant/modelConfig.js", () => ({
  getAssistantRuntimeConfig: vi.fn()
}));

import { getAssistantRuntimeConfig } from "../../../src/modules/assistant/modelConfig.js";
import { createAssistantProvider } from "../../../src/modules/assistant/providers/providerFactory.js";

describe("assistant provider factory", () => {
  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.ASSISTANT_API_KEY;
    delete process.env.ASSISTANT_PROVIDER;
  });

  it("returns a configuration error when a hosted provider has no ASSISTANT_API_KEY", async () => {
    vi.mocked(getAssistantRuntimeConfig).mockResolvedValue({
      providerName: "openai",
      modelName: "gpt-4.1-mini",
      apiKey: undefined
    });

    await expect(createAssistantProvider()).rejects.toThrow("Missing ASSISTANT_API_KEY for OpenAI");
  });
});
