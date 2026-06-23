import {
  getUserTimeZone
} from "../../shared/config/environment.js";
import { getSettings } from "../settings/index.js";
import type { AssistantProviderName } from "./providers/assistantProvider.js";

const DEFAULT_MAX_STEPS = 8;
const DEFAULT_TEMPERATURE = 0;
const DEFAULT_MAX_TOKENS = 320;
const DEFAULT_PROVIDER: AssistantProviderName = "lmstudio";
const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";
const DEFAULT_LM_STUDIO_MODEL = "qwen3-coder-30b";
const DEFAULT_LM_STUDIO_API_KEY = "lm-studio";
const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";
const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-4-6";

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function getAssistantMaxSteps(): number {
  const value = parseOptionalNumber(process.env.ASSISTANT_MAX_STEPS);
  if (!value || value < 1) {
    return DEFAULT_MAX_STEPS;
  }
  return Math.floor(value);
}

export function getAssistantTemperature(): number {
  const value = parseOptionalNumber(process.env.ASSISTANT_TEMPERATURE);
  if (value === undefined || value < 0 || value > 2) {
    return DEFAULT_TEMPERATURE;
  }
  return value;
}

export function getAssistantMaxTokens(): number {
  const value = parseOptionalNumber(process.env.ASSISTANT_MAX_TOKENS);
  if (!value || value < 64) {
    return DEFAULT_MAX_TOKENS;
  }
  return Math.floor(value);
}

export function getAssistantTimeZone(): string {
  return getUserTimeZone();
}

export function getAssistantProviderName(): AssistantProviderName {
  const configuredProvider = process.env.ASSISTANT_PROVIDER?.trim().toLowerCase();
  if (!configuredProvider) {
    return DEFAULT_PROVIDER;
  }

  if (configuredProvider === "lmstudio" || configuredProvider === "lm-studio") {
    return "lmstudio";
  }

  if (configuredProvider === "openai" || configuredProvider === "anthropic") {
    return configuredProvider;
  }

  return DEFAULT_PROVIDER;
}

export function getAssistantBaseUrl(providerName = getAssistantProviderName()): string | undefined {
  const genericBaseUrl = process.env.ASSISTANT_BASE_URL?.trim();
  if (genericBaseUrl) {
    return genericBaseUrl;
  }

  return providerName === "lmstudio" ? DEFAULT_LM_STUDIO_BASE_URL : undefined;
}

export function getAssistantModelName(providerName = getAssistantProviderName()): string {
  const genericModel = process.env.ASSISTANT_MODEL?.trim();
  if (genericModel) {
    return genericModel;
  }

  switch (providerName) {
    case "lmstudio":
      return DEFAULT_LM_STUDIO_MODEL;
    case "openai":
      return DEFAULT_OPENAI_MODEL;
    case "anthropic":
      return DEFAULT_ANTHROPIC_MODEL;
    default:
      return DEFAULT_LM_STUDIO_MODEL;
  }
}

export function getAssistantApiKey(providerName = getAssistantProviderName()): string | undefined {
  const genericApiKey = process.env.ASSISTANT_API_KEY?.trim();
  if (genericApiKey) {
    return genericApiKey;
  }

  switch (providerName) {
    case "lmstudio":
      return DEFAULT_LM_STUDIO_API_KEY;
    case "openai":
    case "anthropic":
      return undefined;
    default:
      return undefined;
  }
}

export type AssistantRuntimeConfig = {
  providerName: AssistantProviderName;
  baseURL?: string;
  modelName: string;
  apiKey?: string;
};

export async function getAssistantRuntimeConfig(): Promise<AssistantRuntimeConfig> {
  const settings = await getSettings();
  const providerName = settings.assistant.provider;
  return {
    providerName,
    baseURL: getAssistantBaseUrl(providerName),
    modelName: settings.assistant.model.trim() || getAssistantModelName(providerName),
    apiKey: settings.assistant.apiKey.trim() || getAssistantApiKey(providerName)
  };
}
