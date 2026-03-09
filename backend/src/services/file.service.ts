import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Task } from "../types/index.js";
import { parseTaskLine } from "../utils/taskParser.js";
import { serializeTask } from "../utils/taskSerializer.js";
import { getSettings } from "./settings.service.js";

function getPendingTasksFilePath(vaultPath: string): string {
  return path.join(vaultPath, "tasks.md");
}

function getCompletedTasksFilePath(vaultPath: string): string {
  return path.join(vaultPath, "completedTasks.md");
}

async function ensureFileExists(filePath: string): Promise<void> {
  try {
    await readFile(filePath, "utf8");
  } catch {
    await writeFile(filePath, "", "utf8");
  }
}

async function ensureVaultTaskFilesExist(vaultPath: string): Promise<void> {
  await mkdir(vaultPath, { recursive: true });
  await Promise.all([ensureFileExists(getPendingTasksFilePath(vaultPath)), ensureFileExists(getCompletedTasksFilePath(vaultPath))]);
}

async function getConfiguredVaultPath(): Promise<string> {
  const settings = await getSettings();
  return settings.vaultPath;
}

async function readTasksFromFile(filePath: string): Promise<Task[]> {
  const content = await readFile(filePath, "utf8");
  return content
    .split(/\r?\n/)
    .map((line) => parseTaskLine(line))
    .filter((task): task is Task => Boolean(task));
}

async function writeTasksToFile(filePath: string, tasks: Task[]): Promise<void> {
  const serializedTasks = tasks.map((task) => serializeTask(task)).join("\n");
  await writeFile(filePath, serializedTasks ? `${serializedTasks}\n` : "", "utf8");
}

async function readTasksByRelativeFilePath(getFilePath: (vaultPath: string) => string): Promise<Task[]> {
  const vaultPath = await getConfiguredVaultPath();
  await ensureVaultTaskFilesExist(vaultPath);
  return readTasksFromFile(getFilePath(vaultPath));
}

async function writeTasksByRelativeFilePath(tasks: Task[], getFilePath: (vaultPath: string) => string): Promise<void> {
  const vaultPath = await getConfiguredVaultPath();
  await ensureVaultTaskFilesExist(vaultPath);
  await writeTasksToFile(getFilePath(vaultPath), tasks);
}

export async function readPendingTasks(): Promise<Task[]> {
  return readTasksByRelativeFilePath(getPendingTasksFilePath);
}

export async function writePendingTasks(tasks: Task[]): Promise<void> {
  await writeTasksByRelativeFilePath(tasks, getPendingTasksFilePath);
}

export async function readCompletedTasks(): Promise<Task[]> {
  return readTasksByRelativeFilePath(getCompletedTasksFilePath);
}

export async function writeCompletedTasks(tasks: Task[]): Promise<void> {
  await writeTasksByRelativeFilePath(tasks, getCompletedTasksFilePath);
}
