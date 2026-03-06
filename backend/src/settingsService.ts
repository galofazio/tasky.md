import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Settings, TagSetting } from "./types.js";
import { settingsSchema } from "./validators.js";

const DEFAULT_VAULT_PATH = path.resolve(process.cwd(), "..", "vault");
const SETTINGS_FILE_PATH = process.env.TASKY_SETTINGS_FILE
  ? path.resolve(process.env.TASKY_SETTINGS_FILE)
  : path.join(DEFAULT_VAULT_PATH, "settings.md");

function parseSettingsContent(content: string): Settings {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let vaultPath = "";
  let colorMode: Settings["colorMode"] = "light";
  const tags: TagSetting[] = [];
  let inTags = false;

  for (const line of lines) {
    if (line.startsWith("vaultPath:")) {
      vaultPath = line.slice("vaultPath:".length).trim();
      inTags = false;
      continue;
    }

    if (line.startsWith("colorMode:")) {
      const nextColorMode = line.slice("colorMode:".length).trim();
      colorMode = nextColorMode === "dark" ? "dark" : "light";
      inTags = false;
      continue;
    }

    if (line === "tags:") {
      inTags = true;
      continue;
    }

    if (inTags && line.startsWith("- ")) {
      const rawTag = line.slice(2).trim();
      const [titlePart, hexPart] = rawTag.split("|").map((part) => part.trim());
      if (titlePart && hexPart) {
        tags.push({ title: titlePart, hex: hexPart });
      }
    }
  }

  return settingsSchema.parse({
    vaultPath,
    colorMode,
    tags
  });
}

function serializeSettings(settings: Settings): string {
  const lines = [`vaultPath: ${settings.vaultPath}`, `colorMode: ${settings.colorMode}`, "", "tags:"];
  for (const tag of settings.tags) {
    lines.push(`- ${tag.title} | ${tag.hex}`);
  }
  return `${lines.join("\n")}\n`;
}

export async function ensureDefaultSettings(): Promise<void> {
  await mkdir(DEFAULT_VAULT_PATH, { recursive: true });

  try {
    await readFile(SETTINGS_FILE_PATH, "utf8");
  } catch {
    const defaultSettings: Settings = {
      vaultPath: DEFAULT_VAULT_PATH.replace(/\\/g, "/"),
      colorMode: "light",
      tags: [
        { title: "work", hex: "#B8D8BA" },
        { title: "personal", hex: "#F4C7AB" },
        { title: "finance", hex: "#C7D3F4" },
        { title: "errands", hex: "#F2D388" }
      ]
    };
    await writeFile(SETTINGS_FILE_PATH, serializeSettings(defaultSettings), "utf8");
  }
}

export async function getSettings(): Promise<Settings> {
  await ensureDefaultSettings();
  const content = await readFile(SETTINGS_FILE_PATH, "utf8");
  return parseSettingsContent(content);
}

export async function updateSettings(input: Settings): Promise<Settings> {
  const settings = settingsSchema.parse(input);
  await mkdir(settings.vaultPath, { recursive: true });
  const serialized = serializeSettings(settings);
  await writeFile(SETTINGS_FILE_PATH, serialized, "utf8");
  const vaultSettingsPath = path.join(settings.vaultPath, "settings.md");
  if (path.resolve(vaultSettingsPath) !== path.resolve(SETTINGS_FILE_PATH)) {
    await writeFile(vaultSettingsPath, serialized, "utf8");
  }
  return settings;
}

export function getSettingsFilePath(): string {
  return SETTINGS_FILE_PATH;
}
