import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Task } from "../types/index.js";
import { parseTaskLine } from "../utils/taskParser.js";
import { serializeTask } from "../utils/taskSerializer.js";
import { getSettings } from "./settings.service.js";

async function ensureVaultFiles(vaultPath: string): Promise<void> {
  await mkdir(vaultPath, { recursive: true });
  await Promise.all([
    ensureFile(path.join(vaultPath, "tasks.md")),
    ensureFile(path.join(vaultPath, "completedTasks.md"))
  ]);
}

async function ensureFile(filePath: string): Promise<void> {
  try {
    await readFile(filePath, "utf8");
  } catch {
    await writeFile(filePath, "", "utf8");
  }
}

async function readTaskFile(filePath: string): Promise<Task[]> {
  const content = await readFile(filePath, "utf8");
  return content
    .split(/\r?\n/)
    .map((line) => parseTaskLine(line))
    .filter((task): task is Task => Boolean(task));
}

async function writeTaskFile(filePath: string, tasks: Task[]): Promise<void> {
  const serialized = tasks.map((task) => serializeTask(task)).join("\n");
  await writeFile(filePath, serialized ? `${serialized}\n` : "", "utf8");
}

export async function readPendingTasks(): Promise<Task[]> {
  const settings = await getSettings();
  await ensureVaultFiles(settings.vaultPath);
  return readTaskFile(path.join(settings.vaultPath, "tasks.md"));
}

export async function writePendingTasks(tasks: Task[]): Promise<void> {
  const settings = await getSettings();
  await ensureVaultFiles(settings.vaultPath);
  await writeTaskFile(path.join(settings.vaultPath, "tasks.md"), tasks);
}

export async function readCompletedTasks(): Promise<Task[]> {
  const settings = await getSettings();
  await ensureVaultFiles(settings.vaultPath);
  return readTaskFile(path.join(settings.vaultPath, "completedTasks.md"));
}

export async function writeCompletedTasks(tasks: Task[]): Promise<void> {
  const settings = await getSettings();
  await ensureVaultFiles(settings.vaultPath);
  await writeTaskFile(path.join(settings.vaultPath, "completedTasks.md"), tasks);
}
