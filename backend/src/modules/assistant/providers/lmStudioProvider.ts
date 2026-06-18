import { OpenAiCompatibleAssistantProvider } from "./openAiCompatibleProvider.js";

type LmStudioProviderOptions = {
  apiKey: string;
  baseURL: string;
  modelName: string;
};

export function createLmStudioProvider(options: LmStudioProviderOptions): OpenAiCompatibleAssistantProvider {
  return new OpenAiCompatibleAssistantProvider({ ...options, providerName: "lmstudio" });
}
