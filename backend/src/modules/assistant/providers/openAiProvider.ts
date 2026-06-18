import { OpenAiCompatibleAssistantProvider } from "./openAiCompatibleProvider.js";

type OpenAiProviderOptions = {
  apiKey: string;
  baseURL?: string;
  modelName: string;
};

export function createOpenAiProvider(options: OpenAiProviderOptions): OpenAiCompatibleAssistantProvider {
  return new OpenAiCompatibleAssistantProvider({ ...options, providerName: "openai" });
}
