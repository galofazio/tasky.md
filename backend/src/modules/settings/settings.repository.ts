import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  getSettingsFilePathFromEnvironment,
  getTaskVaultPathOverride
} from "../../shared/config/environment.js";
import { writeUtf8FileWithBackup } from "../../shared/infrastructure/fileStore.js";

export async function ensureSettingsFileExists(defaultContent: string): Promise<void> {
  const settingsFilePath = getSettingsFilePathFromEnvironment();
  await mkdir(path.dirname(settingsFilePath), { recursive: true });

  try {
    await readFile(settingsFilePath, "utf8");
  } catch {
    await writeUtf8FileWithBackup(settingsFilePath, defaultContent);
  }
}

export async function readSettingsContent(defaultContent: string): Promise<string> {
  await ensureSettingsFileExists(defaultContent);
  return readFile(getSettingsFilePathFromEnvironment(), "utf8");
}

export async function writeSettingsContent(vaultPath: string, content: string): Promise<void> {
  const settingsFilePath = getSettingsFilePathFromEnvironment();
  await writeUtf8FileWithBackup(settingsFilePath, content);

  const vaultSettingsPath = path.join(vaultPath, "settings.md");
  const shouldWriteVaultSettingsFile =
    !getTaskVaultPathOverride() && path.resolve(vaultSettingsPath) !== path.resolve(settingsFilePath);

  if (shouldWriteVaultSettingsFile) {
    await writeUtf8FileWithBackup(vaultSettingsPath, content);
  }
}

async function ensureFileExists(filePath: string, content = ""): Promise<void> {
  try {
    await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    await writeFile(filePath, content, "utf8");
  }
}

export async function ensureVaultScaffold(vaultPath: string): Promise<void> {
  await mkdir(vaultPath, { recursive: true });
  await Promise.all([
    ensureFileExists(path.join(vaultPath, "tasks.md")),
    ensureFileExists(path.join(vaultPath, "completedTasks.md")),
    ensureFileExists(path.join(vaultPath, "audit.jsonl")),
    mkdir(path.join(vaultPath, "assistant"), { recursive: true })
  ]);
}

export function getConfiguredSettingsFilePath(): string {
  return getSettingsFilePathFromEnvironment();
}
