import {
  getAssistantRuntimeConfig
} from "../modelConfig.js";
import type { AssistantProvider, AssistantProviderName } from "./assistantProvider.js";
import { createAnthropicProvider } from "./anthropicProvider.js";
import { createLmStudioProvider } from "./lmStudioProvider.js";
import { createOpenAiProvider } from "./openAiProvider.js";
import { AssistantProviderError } from "./providerErrors.js";

function requireApiKey(providerName: AssistantProviderName, apiKey: string | undefined): string {
  if (!apiKey) {
    throw new AssistantProviderError(providerName, new Error("Missing ASSISTANT_API_KEY"));
  }
  return apiKey;
}

export async function createAssistantProvider(): Promise<AssistantProvider> {
  const { providerName, baseURL, modelName, apiKey: configuredApiKey } = await getAssistantRuntimeConfig();
  const apiKey = requireApiKey(providerName, configuredApiKey);

  switch (providerName) {
    case "lmstudio":
      return createLmStudioProvider({
        apiKey,
        baseURL: baseURL ?? "http://localhost:1234/v1",
        modelName
      });
    case "openai":
      return createOpenAiProvider({ apiKey, baseURL, modelName });
    case "anthropic":
      return createAnthropicProvider({ apiKey, baseURL, modelName });
    default:
      throw new Error(`Unsupported assistant provider: ${providerName satisfies never}`);
  }
}
