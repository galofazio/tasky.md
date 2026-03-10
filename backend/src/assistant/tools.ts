import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";
import { executeTaskMutation } from "./taskMutation.js";

const DEFAULT_VAULT_ROOT = path.resolve(process.cwd(), "..", "vault");
const IGNORED_DIRECTORY_NAMES = new Set([".git", "node_modules"]);
const MAX_SEARCH_MATCHES = 200;
const MIN_EXISTING_NON_EMPTY_LINES_FOR_SAFETY = 3;
const MAX_NON_EMPTY_LINE_REMOVAL_RATIO = 0.5;

type ListDirArgs = {
  relativePath?: string;
};

type GlobFilesArgs = {
  pattern: string;
};

type ReadFileArgs = {
  relativePath: string;
};

type WriteFileArgs = {
  relativePath: string;
  content: string;
  expectedHash?: string;
  force?: boolean;
};

type SearchInFilesArgs = {
  query: string;
};

type AssistantToolArgs = {
  list_dir: ListDirArgs;
  glob_files: GlobFilesArgs;
  read_file: ReadFileArgs;
  write_file: WriteFileArgs;
  search_in_files: SearchInFilesArgs;
  mutate_tasks: Record<string, never>;
};

type AssistantToolName = keyof AssistantToolArgs;

function getVaultRoot(): string {
  return path.resolve(process.env.VAULT_ROOT ?? DEFAULT_VAULT_ROOT);
}

function ensurePathInsideVault(targetPath: string): void {
  const vaultRoot = getVaultRoot();
  const relative = path.relative(vaultRoot, targetPath);
  const escapesVault = relative.startsWith("..") || path.isAbsolute(relative);

  if (escapesVault) {
    throw new Error("Path traversal is not allowed");
  }
}

function normalizeRelativePath(relativePath?: string): string {
  if (typeof relativePath !== "string") {
    return ".";
  }

  const trimmed = relativePath.trim();
  return trimmed.length ? trimmed : ".";
}

function resolveVaultPath(relativePath?: string): string {
  const safeRelativePath = normalizeRelativePath(relativePath);
  if (safeRelativePath.includes("\0")) {
    throw new Error("Invalid path");
  }

  const targetPath = path.resolve(getVaultRoot(), safeRelativePath);
  ensurePathInsideVault(targetPath);
  return targetPath;
}

function toRelativeVaultPath(absolutePath: string): string {
  const vaultRoot = getVaultRoot();
  const relative = path.relative(vaultRoot, absolutePath);
  return relative.split(path.sep).join("/");
}

function isTaskFilePath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/").toLowerCase();
  return normalized.endsWith("/tasks.md") || normalized.endsWith("/completedtasks.md") || normalized === "tasks.md" || normalized === "completedtasks.md";
}

function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function countNonEmptyLines(content: string): number {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0).length;
}

function escapeRegex(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
}

function compileGlobPattern(pattern: string): RegExp {
  const normalizedPattern = pattern.replace(/\\/g, "/").replace(/^\.\/+/, "");
  let regex = "^";

  for (let index = 0; index < normalizedPattern.length; index += 1) {
    const token = normalizedPattern[index];
    const nextToken = normalizedPattern[index + 1];
    const tokenAfterNext = normalizedPattern[index + 2];

    if (token === "*" && nextToken === "*") {
      if (tokenAfterNext === "/") {
        regex += "(?:.*/)?";
        index += 2;
        continue;
      }

      regex += ".*";
      index += 1;
      continue;
    }

    if (token === "*") {
      regex += "[^/]*";
      continue;
    }

    if (token === "?") {
      regex += "[^/]";
      continue;
    }

    regex += escapeRegex(token);
  }

  regex += "$";
  return new RegExp(regex);
}

async function collectVaultFilesRecursive(startDirectoryPath: string): Promise<string[]> {
  const entries = await readdir(startDirectoryPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory() && IGNORED_DIRECTORY_NAMES.has(entry.name)) {
      continue;
    }

    const entryPath = path.join(startDirectoryPath, entry.name);
    ensurePathInsideVault(entryPath);

    if (entry.isDirectory()) {
      files.push(...(await collectVaultFilesRecursive(entryPath)));
      continue;
    }

    if (entry.isFile()) {
      files.push(toRelativeVaultPath(entryPath));
    }
  }

  return files;
}

async function listDirectory(args: ListDirArgs): Promise<{ path: string; entries: Array<{ name: string; type: "file" | "dir" }> }> {
  const directoryPath = resolveVaultPath(args.relativePath);
  const directoryEntries = await readdir(directoryPath, { withFileTypes: true });
  const entries: Array<{ name: string; type: "file" | "dir" }> = directoryEntries
    .filter((entry) => !IGNORED_DIRECTORY_NAMES.has(entry.name))
    .map((entry) => ({
      name: entry.name,
      type: (entry.isDirectory() ? "dir" : "file") as "file" | "dir"
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    path: toRelativeVaultPath(directoryPath) || ".",
    entries
  };
}

async function globFiles(args: GlobFilesArgs): Promise<{ pattern: string; files: string[] }> {
  const pattern = args.pattern?.trim();
  if (!pattern) {
    throw new Error("Pattern is required");
  }

  const patternRegex = compileGlobPattern(pattern);
  const allFiles = await collectVaultFilesRecursive(getVaultRoot());
  const files = allFiles.filter((filePath) => patternRegex.test(filePath)).sort((a, b) => a.localeCompare(b));

  return { pattern, files };
}

async function readVaultFile(args: ReadFileArgs): Promise<{ path: string; content: string; fileHash: string }> {
  const filePath = resolveVaultPath(args.relativePath);
  const content = await readFile(filePath, "utf8");
  return {
    path: toRelativeVaultPath(filePath),
    content,
    fileHash: computeContentHash(content)
  };
}

async function writeVaultFile(args: WriteFileArgs): Promise<{ path: string; backupPath: string | null; bytesWritten: number; fileHash: string }> {
  const relativePath = args.relativePath?.trim();
  if (!relativePath) {
    throw new Error("Path is required");
  }

  if (typeof args.content !== "string") {
    throw new Error("Content must be a string");
  }

  const filePath = resolveVaultPath(relativePath);
  const targetPath = toRelativeVaultPath(filePath);
  if (isTaskFilePath(targetPath)) {
    console.warn("[assistant.tools] blocked_write_file_for_task_path", { path: targetPath });
    throw new Error("Direct write_file edits are blocked for task files. Use mutate_tasks for deterministic validated task changes.");
  }
  const parentDirectory = path.dirname(filePath);
  await mkdir(parentDirectory, { recursive: true });

  let currentContent: string | null = null;
  let backupPath: string | null = null;
  try {
    currentContent = await readFile(filePath, "utf8");
    const currentHash = computeContentHash(currentContent);
    if (!args.expectedHash) {
      throw new Error(
        "Safe write rejected: missing 'expectedHash' for existing file. Call read_file first and pass its fileHash into write_file."
      );
    }
    if (args.expectedHash !== currentHash) {
      throw new Error("Safe write rejected: file changed since last read. Re-read the file and retry with the new fileHash.");
    }

    if (!args.force) {
      const existingNonEmptyLineCount = countNonEmptyLines(currentContent);
      const nextNonEmptyLineCount = countNonEmptyLines(args.content);
      const removedNonEmptyLineCount = existingNonEmptyLineCount - nextNonEmptyLineCount;
      const removedRatio = existingNonEmptyLineCount
        ? removedNonEmptyLineCount / existingNonEmptyLineCount
        : 0;

      const looksLikeLargeDeletion =
        existingNonEmptyLineCount >= MIN_EXISTING_NON_EMPTY_LINES_FOR_SAFETY &&
        removedNonEmptyLineCount > 0 &&
        removedRatio > MAX_NON_EMPTY_LINE_REMOVAL_RATIO;

      if (looksLikeLargeDeletion) {
        throw new Error(
          "Safe write rejected: this edit removes too much existing content. Use minimal edits, or pass force=true only if the user explicitly requested a large replacement."
        );
      }
    }

    backupPath = `${filePath}.bak`;
    await writeFile(backupPath, currentContent, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      throw error;
    }
  }

  await writeFile(filePath, args.content, "utf8");
  const fileStats = await stat(filePath);
  const fileHash = computeContentHash(args.content);

  return {
    path: toRelativeVaultPath(filePath),
    backupPath: backupPath ? toRelativeVaultPath(backupPath) : null,
    bytesWritten: fileStats.size,
    fileHash
  };
}

async function searchInVaultFiles(args: SearchInFilesArgs): Promise<{
  query: string;
  matches: Array<{ path: string; line: number; snippet: string }>;
  truncated: boolean;
}> {
  const query = args.query?.trim();
  if (!query) {
    throw new Error("Query is required");
  }

  const files = await collectVaultFilesRecursive(getVaultRoot());
  const lowercaseQuery = query.toLowerCase();
  const matches: Array<{ path: string; line: number; snippet: string }> = [];
  let truncated = false;

  searchLoop: for (const relativePath of files) {
    const filePath = resolveVaultPath(relativePath);
    let content = "";

    try {
      content = await readFile(filePath, "utf8");
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      if (!lines[index].toLowerCase().includes(lowercaseQuery)) {
        continue;
      }

      matches.push({
        path: relativePath,
        line: index + 1,
        snippet: lines[index].trim().slice(0, 240)
      });

      if (matches.length >= MAX_SEARCH_MATCHES) {
        truncated = true;
        break searchLoop;
      }
    }
  }

  return {
    query,
    matches,
    truncated
  };
}

function parseToolArguments(rawArguments: string | undefined): Record<string, unknown> {
  if (!rawArguments?.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawArguments) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Tool arguments must be an object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new Error("Invalid JSON tool arguments");
  }
}

function getStringValue(argumentsObject: Record<string, unknown>, key: string): string {
  const value = argumentsObject[key];
  if (typeof value !== "string") {
    throw new Error(`Missing or invalid '${key}'`);
  }
  return value;
}

function getOptionalStringValue(argumentsObject: Record<string, unknown>, key: string): string | undefined {
  const value = argumentsObject[key];
  return typeof value === "string" ? value : undefined;
}

function getOptionalBooleanValue(argumentsObject: Record<string, unknown>, key: string): boolean | undefined {
  const value = argumentsObject[key];
  return typeof value === "boolean" ? value : undefined;
}

function parseToolInput<Name extends AssistantToolName>(name: Name, rawArguments: string | undefined): AssistantToolArgs[Name] {
  const argumentsObject = parseToolArguments(rawArguments);

  switch (name) {
    case "list_dir":
      return {
        relativePath: typeof argumentsObject.relativePath === "string" ? argumentsObject.relativePath : undefined
      } as AssistantToolArgs[Name];
    case "glob_files":
      return { pattern: getStringValue(argumentsObject, "pattern") } as AssistantToolArgs[Name];
    case "read_file":
      return { relativePath: getStringValue(argumentsObject, "relativePath") } as AssistantToolArgs[Name];
    case "write_file":
      return {
        relativePath: getStringValue(argumentsObject, "relativePath"),
        content: getStringValue(argumentsObject, "content"),
        expectedHash: getOptionalStringValue(argumentsObject, "expectedHash"),
        force: getOptionalBooleanValue(argumentsObject, "force")
      } as AssistantToolArgs[Name];
    case "search_in_files":
      return { query: getStringValue(argumentsObject, "query") } as AssistantToolArgs[Name];
    case "mutate_tasks":
      return {} as AssistantToolArgs[Name];
    default:
      throw new Error(`Unsupported tool: ${name satisfies never}`);
  }
}

export const assistantToolDefinitions: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "list_dir",
      description: "List files and directories inside the vault for a relative path.",
      parameters: {
        type: "object",
        properties: {
          relativePath: {
            type: "string",
            description: "Path relative to VAULT_ROOT. Defaults to current vault root."
          }
        },
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "glob_files",
      description: "Find files in the vault using a glob pattern like '**/*.md'.",
      parameters: {
        type: "object",
        properties: {
          pattern: {
            type: "string",
            description: "Glob pattern relative to VAULT_ROOT."
          }
        },
        required: ["pattern"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a UTF-8 file from the vault. Returns fileHash for safe writes.",
      parameters: {
        type: "object",
        properties: {
          relativePath: {
            type: "string",
            description: "File path relative to VAULT_ROOT."
          }
        },
        required: ["relativePath"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Write UTF-8 text to a vault file. For existing files, expectedHash from read_file is required. Creates a .bak backup before overwriting. Large deletions are blocked unless force=true.",
      parameters: {
        type: "object",
        properties: {
          relativePath: {
            type: "string",
            description: "File path relative to VAULT_ROOT."
          },
          content: {
            type: "string",
            description: "Full file content to write."
          },
          expectedHash: {
            type: "string",
            description: "For existing files, pass the fileHash returned by read_file."
          },
          force: {
            type: "boolean",
            description: "Only true when the user explicitly requests a large replacement."
          }
        },
        required: ["relativePath", "content"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "mutate_tasks",
      description:
        "Deterministically mutate tasks.md/completedTasks.md with validation. Use this for create/update/delete/complete task requests instead of write_file.",
      parameters: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["create_task", "update_task", "delete_task", "complete_task"]
          },
          relativePath: {
            type: "string",
            description: "Optional path relative to VAULT_ROOT. Defaults to tasks.md."
          },
          task: {
            type: "object",
            description: "Required for create_task.",
            properties: {
              date: { type: "string" },
              title: { type: "string" },
              id: { type: ["string", "null"] },
              time: { type: ["string", "null"] },
              description: { type: ["string", "null"] },
              recurrence: { type: ["string", "null"] },
              location: { type: ["string", "null"] },
              tag: { type: ["string", "null"] },
              notePath: { type: ["string", "null"] },
              completedAt: { type: ["string", "null"] },
              status: { type: "string", enum: ["pending", "inprogress", "completed"] },
              order: { type: "number" }
            },
            additionalProperties: false
          },
          selector: {
            type: "object",
            description: "Required for update_task/delete_task/complete_task.",
            properties: {
              id: { type: "string" },
              date: { type: "string" },
              title: { type: "string" },
              time: { type: "string" },
              description: { type: "string" },
              recurrence: { type: "string" },
              location: { type: "string" },
              tag: { type: "string" },
              notePath: { type: "string" },
              completedAt: { type: "string" },
              status: { type: "string", enum: ["pending", "inprogress", "completed"] }
            },
            additionalProperties: false
          },
          patch: {
            type: "object",
            description: "Required for update_task.",
            properties: {
              date: { type: "string" },
              title: { type: "string" },
              time: { type: ["string", "null"] },
              description: { type: ["string", "null"] },
              recurrence: { type: ["string", "null"] },
              location: { type: ["string", "null"] },
              tag: { type: ["string", "null"] },
              notePath: { type: ["string", "null"] },
              completedAt: { type: ["string", "null"] },
              status: { type: "string", enum: ["pending", "inprogress", "completed"] },
              order: { type: "number" }
            },
            additionalProperties: false
          }
        },
        required: ["action"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_in_files",
      description: "Search for text in vault files and return matching lines with file and line number.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Text query to search for."
          }
        },
        required: ["query"],
        additionalProperties: false
      }
    }
  }
];

export async function executeAssistantToolCall(name: string, rawArguments: string | undefined): Promise<unknown> {
  const toolName = name as AssistantToolName;

  switch (toolName) {
    case "list_dir":
      return listDirectory(parseToolInput("list_dir", rawArguments));
    case "glob_files":
      return globFiles(parseToolInput("glob_files", rawArguments));
    case "read_file":
      return readVaultFile(parseToolInput("read_file", rawArguments));
    case "write_file":
      return writeVaultFile(parseToolInput("write_file", rawArguments));
    case "search_in_files":
      return searchInVaultFiles(parseToolInput("search_in_files", rawArguments));
    case "mutate_tasks":
      return executeTaskMutation(rawArguments);
    default:
      throw new Error(`Unsupported tool: ${name}`);
  }
}
