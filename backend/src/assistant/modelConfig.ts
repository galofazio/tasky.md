const DEFAULT_BASE_URL = "http://localhost:1234/v1";
const DEFAULT_API_KEY = "lm-studio";
const DEFAULT_MODEL = "ministral-3-14b-instruct-2512";
const DEFAULT_MAX_STEPS = 8;
const DEFAULT_TEMPERATURE = 0.1;
const DEFAULT_MAX_TOKENS = 700;

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function getLmStudioBaseUrl(): string {
  return process.env.LM_STUDIO_BASE_URL?.trim() || DEFAULT_BASE_URL;
}

export function getLmStudioApiKey(): string {
  return process.env.LM_STUDIO_API_KEY?.trim() || DEFAULT_API_KEY;
}

export function getLmStudioModelName(): string {
  return process.env.LM_STUDIO_MODEL?.trim() || DEFAULT_MODEL;
}

export function getFallbackModelPrefixes(): string[] {
  return ["ministral-3-14b-instruct", "ministral", "qwen/qwen3-coder-30b", "qwen3-coder-30b"];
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
  return process.env.ASSISTANT_TIMEZONE?.trim() || "America/Argentina/Buenos_Aires";
}
