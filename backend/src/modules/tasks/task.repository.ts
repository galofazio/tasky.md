import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeUtf8FileWithBackup } from "../../shared/infrastructure/fileStore.js";
import { resolveTaskVaultPath } from "./task.dependencies.js";
import type { Task } from "./task.type.js";
import { parseTaskLine } from "./taskParser.js";
import { serializeTask } from "./taskSerializer.js";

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
  await Promise.all([
    ensureFileExists(getPendingTasksFilePath(vaultPath)),
    ensureFileExists(getCompletedTasksFilePath(vaultPath))
  ]);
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
  await writeUtf8FileWithBackup(filePath, serializedTasks ? `${serializedTasks}\n` : "");
}

async function readTasksByFilePath(
  getFilePath: (vaultPath: string) => string,
  configuredVaultPath?: string
): Promise<Task[]> {
  const vaultPath = configuredVaultPath ?? (await resolveTaskVaultPath());
  await ensureVaultTaskFilesExist(vaultPath);
  return readTasksFromFile(getFilePath(vaultPath));
}

async function writeTasksByFilePath(
  tasks: Task[],
  getFilePath: (vaultPath: string) => string,
  configuredVaultPath?: string
): Promise<void> {
  const vaultPath = configuredVaultPath ?? (await resolveTaskVaultPath());
  await ensureVaultTaskFilesExist(vaultPath);
  await writeTasksToFile(getFilePath(vaultPath), tasks);
}

export function readPendingTasks(vaultPath?: string): Promise<Task[]> {
  return readTasksByFilePath(getPendingTasksFilePath, vaultPath);
}

export function writePendingTasks(tasks: Task[], vaultPath?: string): Promise<void> {
  return writeTasksByFilePath(tasks, getPendingTasksFilePath, vaultPath);
}

export function readCompletedTasks(vaultPath?: string): Promise<Task[]> {
  return readTasksByFilePath(getCompletedTasksFilePath, vaultPath);
}

export function writeCompletedTasks(tasks: Task[], vaultPath?: string): Promise<void> {
  return writeTasksByFilePath(tasks, getCompletedTasksFilePath, vaultPath);
}
