import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Settings, TagSetting } from "./types.js";
import { parseTaskLine } from "./taskParser.js";
import { serializeTask } from "./taskSerializer.js";
import type { Task } from "./types.js";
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

function comparePending(a: Task, b: Task): number {
  return a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title);
}

function compareCompleted(a: Task, b: Task): number {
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

function rewriteTaskTags(tasks: Task[], renames: Map<string, string>): Task[] {
  return tasks.map((task) => {
    const currentTag = task.tag?.trim();
    if (!currentTag) {
      return task;
    }

    const nextTag = renames.get(currentTag);
    if (!nextTag) {
      return task;
    }

    return {
      ...task,
      tag: nextTag
    };
  });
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

async function syncTaskTags(previousSettings: Settings, nextSettings: Settings): Promise<void> {
  const renames = buildTagRenameMap(previousSettings.tags, nextSettings.tags);
  if (!renames.size) {
    return;
  }

  const pendingFilePath = path.join(nextSettings.vaultPath, "tasks.md");
  const completedFilePath = path.join(nextSettings.vaultPath, "completedTasks.md");

  const [pendingTasks, completedTasks] = await Promise.all([
    readTasksFromFile(pendingFilePath),
    readTasksFromFile(completedFilePath)
  ]);

  const nextPendingTasks = rewriteTaskTags(pendingTasks, renames).sort(comparePending);
  const nextCompletedTasks = rewriteTaskTags(completedTasks, renames).sort(compareCompleted);

  await Promise.all([
    writeTasksToFile(pendingFilePath, nextPendingTasks),
    writeTasksToFile(completedFilePath, nextCompletedTasks)
  ]);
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
  const previousSettings = await getSettings();
  const settings = settingsSchema.parse(input);
  await mkdir(settings.vaultPath, { recursive: true });
  await syncTaskTags(previousSettings, settings);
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
