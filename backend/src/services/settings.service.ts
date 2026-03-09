import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Settings, TagSetting, Task } from "../types/index.js";
import { parseTaskLine } from "../utils/taskParser.js";
import { serializeTask } from "../utils/taskSerializer.js";
import { settingsSchema } from "../utils/validatorsUtil.js";

const DEFAULT_VAULT_PATH = path.resolve(process.cwd(), "..", "vault");
const SETTINGS_FILE_PATH = process.env.TASKY_SETTINGS_FILE
  ? path.resolve(process.env.TASKY_SETTINGS_FILE)
  : path.join(DEFAULT_VAULT_PATH, "settings.md");

function getNonEmptyTrimmedLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseVaultPathLine(line: string): string | null {
  if (!line.startsWith("vaultPath:")) {
    return null;
  }

  return line.slice("vaultPath:".length).trim();
}

function parseColorModeLine(line: string): Settings["colorMode"] | null {
  if (!line.startsWith("colorMode:")) {
    return null;
  }

  const parsedColorMode = line.slice("colorMode:".length).trim();
  return parsedColorMode === "dark" ? "dark" : "light";
}

function parseTagFromLine(line: string): TagSetting | null {
  if (!line.startsWith("- ")) {
    return null;
  }

  const rawTag = line.slice(2).trim();
  const [title, hex] = rawTag.split("|").map((part) => part.trim());

  if (!title || !hex) {
    return null;
  }

  return { title, hex };
}

function parseSettingsFromLines(lines: string[]): Settings {
  let vaultPath = "";
  let colorMode: Settings["colorMode"] = "light";
  const tags: TagSetting[] = [];
  let isInsideTagsSection = false;

  for (const line of lines) {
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

    if (!isInsideTagsSection) {
      continue;
    }

    const parsedTag = parseTagFromLine(line);
    if (parsedTag) {
      tags.push(parsedTag);
    }
  }

  return settingsSchema.parse({
    vaultPath,
    colorMode,
    tags
  });
}

function parseSettingsContent(content: string): Settings {
  return parseSettingsFromLines(getNonEmptyTrimmedLines(content));
}

function serializeSettings(settings: Settings): string {
  const lines = [`vaultPath: ${settings.vaultPath}`, `colorMode: ${settings.colorMode}`, "", "tags:"];
  for (const tag of settings.tags) {
    lines.push(`- ${tag.title} | ${tag.hex}`);
  }
  return `${lines.join("\n")}\n`;
}

function getPendingOrder(task: Task): number {
  if (Number.isInteger(task.order) && (task.order ?? 0) > 0) {
    return task.order as number;
  }

  return Number.MAX_SAFE_INTEGER;
}

function comparePendingBySchedule(a: Task, b: Task): number {
  return a.date.localeCompare(b.date) || getPendingOrder(a) - getPendingOrder(b) || a.title.localeCompare(b.title);
}

function compareCompletedByTime(a: Task, b: Task): number {
  return (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.title.localeCompare(b.title);
}

function buildTagRenameMap(previousTags: TagSetting[], nextTags: TagSetting[]): Map<string, string> {
  const renames = new Map<string, string>();
  const sharedLength = Math.min(previousTags.length, nextTags.length);

  for (let index = 0; index < sharedLength; index += 1) {
    const previousTitle = previousTags[index]?.title.trim();
    const nextTitle = nextTags[index]?.title.trim();

    if (!previousTitle || !nextTitle) {
      continue;
    }

    if (previousTitle !== nextTitle) {
      renames.set(previousTitle, nextTitle);
    }
  }

  return renames;
}

function renameTaskTag(task: Task, tagRenames: Map<string, string>): Task {
  const currentTag = task.tag?.trim();
  if (!currentTag) {
    return task;
  }

  const renamedTag = tagRenames.get(currentTag);
  if (!renamedTag) {
    return task;
  }

  return {
    ...task,
    tag: renamedTag
  };
}

function applyTagRenamesToTasks(tasks: Task[], tagRenames: Map<string, string>): Task[] {
  return tasks.map((task) => renameTaskTag(task, tagRenames));
}

async function readTasksFromFile(filePath: string): Promise<Task[]> {
  try {
    const content = await readFile(filePath, "utf8");
    return content
      .split(/\r?\n/)
      .map((line) => parseTaskLine(line))
      .filter((task): task is Task => Boolean(task));
  } catch {
    return [];
  }
}

async function writeTasksToFile(filePath: string, tasks: Task[]): Promise<void> {
  const serialized = tasks.map((task) => serializeTask(task)).join("\n");
  await writeFile(filePath, serialized ? `${serialized}\n` : "", "utf8");
}

function getPendingTasksFilePath(vaultPath: string): string {
  return path.join(vaultPath, "tasks.md");
}

function getCompletedTasksFilePath(vaultPath: string): string {
  return path.join(vaultPath, "completedTasks.md");
}

async function syncTaskTags(previousSettings: Settings, nextSettings: Settings): Promise<void> {
  const tagRenames = buildTagRenameMap(previousSettings.tags, nextSettings.tags);
  if (!tagRenames.size) {
    return;
  }

  const pendingTasksFilePath = getPendingTasksFilePath(nextSettings.vaultPath);
  const completedTasksFilePath = getCompletedTasksFilePath(nextSettings.vaultPath);

  const [pendingTasks, completedTasks] = await Promise.all([
    readTasksFromFile(pendingTasksFilePath),
    readTasksFromFile(completedTasksFilePath)
  ]);

  const renamedPendingTasks = applyTagRenamesToTasks(pendingTasks, tagRenames).sort(comparePendingBySchedule);
  const renamedCompletedTasks = applyTagRenamesToTasks(completedTasks, tagRenames).sort(compareCompletedByTime);

  await Promise.all([
    writeTasksToFile(pendingTasksFilePath, renamedPendingTasks),
    writeTasksToFile(completedTasksFilePath, renamedCompletedTasks)
  ]);
}

function createDefaultSettings(): Settings {
  return {
    vaultPath: DEFAULT_VAULT_PATH.replace(/\\/g, "/"),
    colorMode: "light",
    tags: [
      { title: "work", hex: "#B8D8BA" },
      { title: "personal", hex: "#F4C7AB" },
      { title: "finance", hex: "#C7D3F4" },
      { title: "errands", hex: "#F2D388" }
    ]
  };
}

async function writeSettingsFile(settingsFilePath: string, settings: Settings): Promise<void> {
  await writeFile(settingsFilePath, serializeSettings(settings), "utf8");
}

async function ensureSettingsFileExists(): Promise<void> {
  await mkdir(DEFAULT_VAULT_PATH, { recursive: true });

  try {
    await readFile(SETTINGS_FILE_PATH, "utf8");
  } catch {
    await writeSettingsFile(SETTINGS_FILE_PATH, createDefaultSettings());
  }
}

async function readSettingsFileContent(): Promise<string> {
  await ensureSettingsFileExists();
  return readFile(SETTINGS_FILE_PATH, "utf8");
}

async function writeSettingsToConfiguredLocations(settings: Settings): Promise<void> {
  const serializedSettings = serializeSettings(settings);
  await writeFile(SETTINGS_FILE_PATH, serializedSettings, "utf8");

  const vaultSettingsPath = path.join(settings.vaultPath, "settings.md");
  const shouldWriteVaultSettingsFile = path.resolve(vaultSettingsPath) !== path.resolve(SETTINGS_FILE_PATH);

  if (shouldWriteVaultSettingsFile) {
    await writeFile(vaultSettingsPath, serializedSettings, "utf8");
  }
}

export async function ensureDefaultSettings(): Promise<void> {
  await ensureSettingsFileExists();
}

export async function getSettings(): Promise<Settings> {
  const settingsContent = await readSettingsFileContent();
  return parseSettingsContent(settingsContent);
}

export async function updateSettings(input: Settings): Promise<Settings> {
  const previousSettings = await getSettings();
  const nextSettings = settingsSchema.parse(input);

  await mkdir(nextSettings.vaultPath, { recursive: true });
  await syncTaskTags(previousSettings, nextSettings);
  await writeSettingsToConfiguredLocations(nextSettings);

  return nextSettings;
}

export function getSettingsFilePath(): string {
  return SETTINGS_FILE_PATH;
}
