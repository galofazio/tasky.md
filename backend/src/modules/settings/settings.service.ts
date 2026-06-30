import { getDefaultVaultPath, getTaskVaultPathOverride } from "../../shared/config/environment.js";
import { propagateTaskTagRenames } from "../tasks/index.js";
import {
  ensureSettingsFileExists,
  ensureVaultScaffold,
  getConfiguredSettingsFilePath,
  readSettingsContent,
  writeSettingsContent
} from "./settings.repository.js";
import { settingsSchema } from "./settings.schema.js";
import type { AssistantSettings, AssistantSettingsProvider, Settings } from "./settings.type.js";
import type { TagSetting } from "./tag-setting.type.js";

const DEFAULT_ASSISTANT_PROVIDER: AssistantSettingsProvider = "lmstudio";
const DEFAULT_LM_STUDIO_MODEL = "qwen3-coder-30b";
const DEFAULT_LM_STUDIO_API_KEY = "lm-studio";
const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";
const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-4-6";
const DEFAULT_ACCENT_COLOR = "#2F8F69";

function getNonEmptyTrimmedLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseVaultPathLine(line: string): string | null {
  return line.startsWith("vaultPath:") ? line.slice("vaultPath:".length).trim() : null;
}

function parseColorModeLine(line: string): Settings["colorMode"] | null {
  if (!line.startsWith("colorMode:")) {
    return null;
  }
  return line.slice("colorMode:".length).trim() === "dark" ? "dark" : "light";
}

function parseAccentColorLine(line: string): string | null {
  return line.startsWith("accentColor:") ? line.slice("accentColor:".length).trim() : null;
}

function normalizeAssistantProvider(provider: string | undefined): AssistantSettingsProvider {
  const normalizedProvider = provider?.trim().toLowerCase();
  if (normalizedProvider === "lmstudio" || normalizedProvider === "lm-studio") {
    return "lmstudio";
  }
  if (normalizedProvider === "openai" || normalizedProvider === "anthropic") {
    return normalizedProvider;
  }
  return DEFAULT_ASSISTANT_PROVIDER;
}

function getDefaultAssistantModel(provider: AssistantSettingsProvider): string {
  const configuredModel = process.env.ASSISTANT_MODEL?.trim();
  if (configuredModel) {
    return configuredModel;
  }

  switch (provider) {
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

function createDefaultAssistantSettings(): AssistantSettings {
  const provider = normalizeAssistantProvider(process.env.ASSISTANT_PROVIDER);
  return {
    provider,
    model: getDefaultAssistantModel(provider),
    apiKey: process.env.ASSISTANT_API_KEY?.trim() || (provider === "lmstudio" ? DEFAULT_LM_STUDIO_API_KEY : "")
  };
}

function parseAssistantSettingLine(line: string, assistant: AssistantSettings): void {
  const [key, ...valueParts] = line.split(":");
  const value = valueParts.join(":").trim();
  switch (key?.trim()) {
    case "provider":
      assistant.provider = normalizeAssistantProvider(value);
      break;
    case "model":
      assistant.model = value;
      break;
    case "apiKey":
      assistant.apiKey = value;
      break;
    default:
      break;
  }
}

function parseTagFromLine(line: string): TagSetting | null {
  if (!line.startsWith("- ")) {
    return null;
  }

  const [title, hex] = line
    .slice(2)
    .trim()
    .split("|")
    .map((part) => part.trim());
  return title && hex ? { title, hex } : null;
}

function parseSettingsContent(content: string): Settings {
  let vaultPath = "";
  let colorMode: Settings["colorMode"] = "dark";
  let accentColor: string | null = null;
  const assistant = createDefaultAssistantSettings();
  const tags: TagSetting[] = [];
  let isInsideTagsSection = false;
  let isInsideAssistantSection = false;

  for (const line of getNonEmptyTrimmedLines(content)) {
    const parsedVaultPath = parseVaultPathLine(line);
    if (parsedVaultPath !== null) {
      vaultPath = parsedVaultPath;
      isInsideTagsSection = false;
      isInsideAssistantSection = false;
      continue;
    }

    const parsedColorMode = parseColorModeLine(line);
    if (parsedColorMode !== null) {
      colorMode = parsedColorMode;
      isInsideTagsSection = false;
      isInsideAssistantSection = false;
      continue;
    }

    const parsedAccentColor = parseAccentColorLine(line);
    if (parsedAccentColor !== null) {
      accentColor = parsedAccentColor;
      isInsideTagsSection = false;
      isInsideAssistantSection = false;
      continue;
    }

    if (line === "assistant:") {
      isInsideAssistantSection = true;
      isInsideTagsSection = false;
      continue;
    }

    if (line === "tags:") {
      isInsideTagsSection = true;
      isInsideAssistantSection = false;
      continue;
    }

    if (isInsideAssistantSection) {
      parseAssistantSettingLine(line, assistant);
      continue;
    }

    if (isInsideTagsSection) {
      const parsedTag = parseTagFromLine(line);
      if (parsedTag) {
        tags.push(parsedTag);
      }
    }
  }

  return settingsSchema.parse({
    vaultPath,
    colorMode,
    accentColor: accentColor ?? DEFAULT_ACCENT_COLOR,
    assistant,
    tags
  });
}

function serializeSettings(settings: Settings): string {
  const lines = [
    `vaultPath: ${settings.vaultPath}`,
    `colorMode: ${settings.colorMode}`,
    `accentColor: ${settings.accentColor}`,
    "",
    "assistant:",
    `provider: ${settings.assistant.provider}`,
    `model: ${settings.assistant.model}`,
    `apiKey: ${settings.assistant.apiKey}`,
    "",
    "tags:"
  ];
  for (const tag of settings.tags) {
    lines.push(`- ${tag.title} | ${tag.hex}`);
  }
  return `${lines.join("\n")}\n`;
}

function createDefaultSettings(): Settings {
  return {
    vaultPath: getDefaultVaultPath().replace(/\\/g, "/"),
    colorMode: "dark",
    accentColor: DEFAULT_ACCENT_COLOR,
    assistant: createDefaultAssistantSettings(),
    tags: [
      { title: "work", hex: "#B8D8BA" },
      { title: "personal", hex: "#F4C7AB" },
      { title: "finance", hex: "#C7D3F4" },
      { title: "errands", hex: "#F2D388" }
    ]
  };
}

function getDefaultSettingsContent(): string {
  return serializeSettings(createDefaultSettings());
}

export async function ensureDefaultSettings(): Promise<void> {
  await ensureSettingsFileExists(getDefaultSettingsContent());
}

export async function getSettings(): Promise<Settings> {
  const settings = parseSettingsContent(await readSettingsContent(getDefaultSettingsContent()));
  const vaultPathOverride = getTaskVaultPathOverride();
  return vaultPathOverride ? { ...settings, vaultPath: vaultPathOverride } : settings;
}

export async function updateSettings(input: Settings): Promise<Settings> {
  const previousSettings = await getSettings();
  const parsedSettings = settingsSchema.parse(input);
  const vaultPathOverride = getTaskVaultPathOverride();
  const nextSettings = vaultPathOverride ? { ...parsedSettings, vaultPath: vaultPathOverride } : parsedSettings;

  await ensureVaultScaffold(nextSettings.vaultPath);
  await propagateTaskTagRenames(nextSettings.vaultPath, previousSettings.tags, nextSettings.tags);
  await writeSettingsContent(nextSettings.vaultPath, serializeSettings(nextSettings));

  return nextSettings;
}

export function getSettingsFilePath(): string {
  return getConfiguredSettingsFilePath();
}
