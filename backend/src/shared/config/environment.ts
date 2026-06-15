import path from "node:path";

const DEFAULT_BACKEND_PORT = 3001;
const DEFAULT_ASSISTANT_BASE_URL = "http://localhost:1234/v1";
const DEFAULT_ASSISTANT_MODEL = "qwen3-coder-30b";
const DEFAULT_ASSISTANT_API_KEY = "lm-studio";
const DEFAULT_USER_TIMEZONE = "America/Argentina/Buenos_Aires";

export function getBackendPort(): number {
  const configuredPort = Number(process.env.PORT);
  return Number.isInteger(configuredPort) && configuredPort > 0 ? configuredPort : DEFAULT_BACKEND_PORT;
}

export function getDefaultVaultPath(): string {
  return path.resolve(process.cwd(), "..", "vault");
}

export function getSettingsFilePathFromEnvironment(): string {
  const configuredPath = process.env.TASKY_SETTINGS_FILE?.trim();
  return configuredPath ? path.resolve(configuredPath) : path.join(getDefaultVaultPath(), "settings.md");
}

export function getTaskVaultPathOverride(): string | undefined {
  const configuredPath = process.env.TASKY_VAULT_PATH?.trim();
  return configuredPath ? path.resolve(configuredPath) : undefined;
}

export function getAssistantVaultRoot(): string {
  return path.resolve(process.env.VAULT_ROOT?.trim() || getDefaultVaultPath());
}

export function getAssistantBaseUrl(): string {
  return process.env.LM_STUDIO_BASE_URL?.trim() || DEFAULT_ASSISTANT_BASE_URL;
}

export function getAssistantModelName(): string {
  return process.env.LM_STUDIO_MODEL?.trim() || DEFAULT_ASSISTANT_MODEL;
}

export function getAssistantApiKey(): string {
  return process.env.LM_STUDIO_API_KEY?.trim() || DEFAULT_ASSISTANT_API_KEY;
}

export function getUserTimeZone(): string {
  return process.env.USER_TIMEZONE?.trim() || process.env.ASSISTANT_TIMEZONE?.trim() || DEFAULT_USER_TIMEZONE;
}
