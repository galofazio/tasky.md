import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("settings service", () => {
  let givenTempDir = "";
  let givenSettingsFilePath = "";

  beforeEach(async () => {
    givenTempDir = await givenTemporaryDirectory();
    givenSettingsFilePath = path.join(givenTempDir, "settings.md");
    process.env.TASKY_SETTINGS_FILE = givenSettingsFilePath;
    vi.resetModules();
  });

  afterEach(async () => {
    delete process.env.TASKY_SETTINGS_FILE;
    await whenRemovingDirectory(givenTempDir);
  });

  it("creates default settings file when missing", async () => {
    const givenService = await whenImportingSettingsService();

    await whenEnsuringDefaultSettings(givenService.ensureDefaultSettings);
    const whenFileContentIsRead = await whenReadingFile(givenSettingsFilePath);

    thenFileContainsVaultPath(whenFileContentIsRead);
    thenFileContainsColorMode(whenFileContentIsRead, "colorMode: dark");
    thenFileContainsAccentColor(whenFileContentIsRead, "accentColor: #2F8F69");
  });

  it("reads settings from markdown content", async () => {
    const givenContent = givenSettingsFileContent(givenTempDir);
    await whenWritingFile(givenSettingsFilePath, givenContent);
    const givenService = await whenImportingSettingsService();

    const whenSettingsAreRead = await whenGettingSettings(givenService.getSettings);

    thenSettingsHaveExpectedMode(whenSettingsAreRead.colorMode, "dark");
    thenSettingsHaveExpectedAccent(whenSettingsAreRead.accentColor, "#2F8F69");
  });

  it("updates settings and writes vault settings file", async () => {
    const givenVaultPath = path.join(givenTempDir, "vault");
    await whenEnsuringDirectoryExists(givenVaultPath);
    await whenWritingFile(givenSettingsFilePath, givenSettingsFileContent(givenVaultPath));
    await whenWritingFile(path.join(givenVaultPath, "tasks.md"), "");
    await whenWritingFile(path.join(givenVaultPath, "completedTasks.md"), "");
    const givenService = await whenImportingSettingsService();

    await whenUpdatingSettings(givenService.updateSettings, givenUpdatedSettings(givenVaultPath));
    const whenVaultSettingsContentIsRead = await whenReadingFile(path.join(givenVaultPath, "settings.md"));

    thenFileContainsColorMode(whenVaultSettingsContentIsRead, "colorMode: light");
    thenFileContainsAccentColor(whenVaultSettingsContentIsRead, "accentColor: #8844CC");
  });

  it("creates required vault files when changing to a new local vault path", async () => {
    const previousVaultPath = path.join(givenTempDir, "previous-vault");
    const nextVaultPath = path.join(givenTempDir, "next-vault");
    await whenEnsuringDirectoryExists(previousVaultPath);
    await whenWritingFile(givenSettingsFilePath, givenSettingsFileContent(previousVaultPath));
    const givenService = await whenImportingSettingsService();

    await whenUpdatingSettings(givenService.updateSettings, givenUpdatedSettings(nextVaultPath));

    await expect(whenReadingFile(path.join(nextVaultPath, "tasks.md"))).resolves.toBe("");
    await expect(whenReadingFile(path.join(nextVaultPath, "completedTasks.md"))).resolves.toBe("");
    await expect(whenReadingFile(path.join(nextVaultPath, "audit.jsonl"))).resolves.toBe("");
    await expect(whenReadingFile(path.join(nextVaultPath, "settings.md"))).resolves.toContain(`vaultPath: ${nextVaultPath}`);
  });
});

async function givenTemporaryDirectory(): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), "tasky-settings-service-"));
}

function givenSettingsFileContent(vaultPath: string): string {
  return `vaultPath: ${vaultPath}\ncolorMode: dark\n\ntags:\n- work | #B8D8BA\n`;
}

function givenUpdatedSettings(vaultPath: string) {
  return {
    vaultPath,
    colorMode: "light" as const,
    accentColor: "#8844CC",
    assistant: { provider: "openai" as const, model: "gpt-4o-mini", apiKey: "test-key" },
    tags: [{ title: "work", hex: "#B8D8BA" }]
  };
}

async function whenImportingSettingsService() {
  return import("../../../src/modules/settings/settings.service.js");
}

async function whenEnsuringDefaultSettings(ensureDefaultSettings: () => Promise<void>): Promise<void> {
  await ensureDefaultSettings();
}

async function whenGettingSettings(getSettings: () => Promise<{ colorMode: string; accentColor: string }>) {
  return getSettings();
}

async function whenUpdatingSettings(
  updateSettings: (settings: ReturnType<typeof givenUpdatedSettings>) => Promise<unknown>,
  settings: ReturnType<typeof givenUpdatedSettings>
): Promise<void> {
  await updateSettings(settings);
}

async function whenWritingFile(filePath: string, content: string): Promise<void> {
  await writeFile(filePath, content, "utf8");
}

async function whenEnsuringDirectoryExists(directoryPath: string): Promise<void> {
  await mkdir(directoryPath, { recursive: true });
}

async function whenReadingFile(filePath: string): Promise<string> {
  return readFile(filePath, "utf8");
}

async function whenRemovingDirectory(directoryPath: string): Promise<void> {
  if (!directoryPath) {
    return;
  }
  await rm(directoryPath, { recursive: true, force: true });
}

function thenFileContainsVaultPath(content: string): void {
  expect(content).toContain("vaultPath:");
}

function thenSettingsHaveExpectedMode(actualMode: string, expectedMode: string): void {
  expect(actualMode).toBe(expectedMode);
}

function thenSettingsHaveExpectedAccent(actualAccent: string, expectedAccent: string): void {
  expect(actualAccent).toBe(expectedAccent);
}

function thenFileContainsColorMode(content: string, expectedToken: string): void {
  expect(content).toContain(expectedToken);
}

function thenFileContainsAccentColor(content: string, expectedToken: string): void {
  expect(content).toContain(expectedToken);
}
