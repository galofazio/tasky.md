import { mkdir } from "node:fs/promises";
import { getDefaultVaultPath, getTaskVaultPathOverride } from "../../shared/config/environment.js";
import { propagateTaskTagRenames } from "../tasks/index.js";
import {
  ensureSettingsFileExists,
  getConfiguredSettingsFilePath,
  readSettingsContent,
  writeSettingsContent
} from "./settings.repository.js";
import { settingsSchema } from "./settings.schema.js";
import type { Settings } from "./settings.type.js";
import type { TagSetting } from "./tag-setting.type.js";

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
  let colorMode: Settings["colorMode"] = "light";
  const tags: TagSetting[] = [];
  let isInsideTagsSection = false;

  for (const line of getNonEmptyTrimmedLines(content)) {
    const parsedVaultPath = parseVaultPathLine(line);
    if (parsedVaultPath !== null) {
      vaultPath = parsedVaultPath;
      isInsideTagsSection = false;
      continue;
    }

    const parsedColorMode = parseColorModeLine(line);
    if (parsedColorMode !== null) {
      colorMode = parsedColorMode;
      isInsideTagsSection = false;
      continue;
    }

    if (line === "tags:") {
      isInsideTagsSection = true;
      continue;
    }

    if (isInsideTagsSection) {
      const parsedTag = parseTagFromLine(line);
      if (parsedTag) {
        tags.push(parsedTag);
      }
    }
  }

  return settingsSchema.parse({ vaultPath, colorMode, tags });
}

function serializeSettings(settings: Settings): string {
  const lines = [`vaultPath: ${settings.vaultPath}`, `colorMode: ${settings.colorMode}`, "", "tags:"];
  for (const tag of settings.tags) {
    lines.push(`- ${tag.title} | ${tag.hex}`);
  }
  return `${lines.join("\n")}\n`;
}

function createDefaultSettings(): Settings {
  return {
    vaultPath: getDefaultVaultPath().replace(/\\/g, "/"),
    colorMode: "light",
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

  await mkdir(nextSettings.vaultPath, { recursive: true });
  await propagateTaskTagRenames(nextSettings.vaultPath, previousSettings.tags, nextSettings.tags);
  await writeSettingsContent(nextSettings.vaultPath, serializeSettings(nextSettings));

  return nextSettings;
}

export function getSettingsFilePath(): string {
  return getConfiguredSettingsFilePath();
}
