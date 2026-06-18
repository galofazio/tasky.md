import { afterEach, describe, expect, it } from "vitest";
import { createAssistantProvider } from "../../../src/modules/assistant/providers/providerFactory.js";

describe("assistant provider factory", () => {
  afterEach(() => {
    delete process.env.ASSISTANT_API_KEY;
    delete process.env.ASSISTANT_PROVIDER;
  });

  it("returns a configuration error when a hosted provider has no ASSISTANT_API_KEY", () => {
    process.env.ASSISTANT_PROVIDER = "openai";

    expect(() => createAssistantProvider()).toThrow("Missing ASSISTANT_API_KEY for OpenAI");
  });
});
