import {
  getAssistantApiKey,
  getAssistantBaseUrl,
  getAssistantModelName,
  getAssistantProviderName
} from "../modelConfig.js";
import type { AssistantProvider, AssistantProviderName } from "./assistantProvider.js";
import { createAnthropicProvider } from "./anthropicProvider.js";
import { createLmStudioProvider } from "./lmStudioProvider.js";
import { createOpenAiProvider } from "./openAiProvider.js";
import { AssistantProviderError } from "./providerErrors.js";

function requireApiKey(providerName: AssistantProviderName): string {
  const apiKey = getAssistantApiKey(providerName);
  if (!apiKey) {
    throw new AssistantProviderError(providerName, new Error("Missing ASSISTANT_API_KEY"));
  }
  return apiKey;
}

export function createAssistantProvider(providerName = getAssistantProviderName()): AssistantProvider {
  const modelName = getAssistantModelName(providerName);
  const apiKey = requireApiKey(providerName);
  const baseURL = getAssistantBaseUrl(providerName);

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
