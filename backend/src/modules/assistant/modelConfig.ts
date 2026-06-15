import {
  getAssistantApiKey,
  getAssistantBaseUrl,
  getAssistantModelName,
  getUserTimeZone
} from "../../shared/config/environment.js";

const DEFAULT_MAX_STEPS = 8;
const DEFAULT_TEMPERATURE = 0;
const DEFAULT_MAX_TOKENS = 320;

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

export { getAssistantApiKey, getAssistantBaseUrl, getAssistantModelName };
