import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAssistantVaultRoot } from "../../shared/config/environment.js";
import type { AssistantToolDefinition } from "./providers/assistantProvider.js";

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

type AppendToFileArgs = {
  relativePath: string;
  content: string;
  expectedHash?: string;
};

type ReplaceInFileArgs = {
  relativePath: string;
  search: string;
  replacement: string;
  expectedHash?: string;
  replaceAll?: boolean;
};

type SearchInFilesArgs = {
  query: string;
};

type AssistantToolArgs = {
  list_dir: ListDirArgs;
  glob_files: GlobFilesArgs;
  read_file: ReadFileArgs;
  write_file: WriteFileArgs;
  append_to_file: AppendToFileArgs;
  replace_in_file: ReplaceInFileArgs;
  search_in_files: SearchInFilesArgs;
};

type AssistantToolName = keyof AssistantToolArgs;

function getVaultRoot(): string {
  return getAssistantVaultRoot();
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

async function readExistingFileForEdit(filePath: string, expectedHash: string | undefined): Promise<{ content: string; currentHash: string }> {
  const currentContent = await readFile(filePath, "utf8");
  const currentHash = computeContentHash(currentContent);
  if (!expectedHash) {
    throw new Error(
      "Safe edit rejected: missing 'expectedHash' for existing file. Call read_file first and pass its fileHash into the edit tool."
    );
  }
  if (expectedHash !== currentHash) {
    throw new Error("Safe edit rejected: file changed since last read. Re-read the file and retry with the new fileHash.");
  }

  return { content: currentContent, currentHash };
}

async function writeEditedVaultFile(
  filePath: string,
  previousContent: string | null,
  nextContent: string
): Promise<{ path: string; backupPath: string | null; bytesWritten: number; fileHash: string }> {
  const parentDirectory = path.dirname(filePath);
  await mkdir(parentDirectory, { recursive: true });

  let backupPath: string | null = null;
  if (previousContent !== null) {
    backupPath = `${filePath}.bak`;
    await writeFile(backupPath, previousContent, "utf8");
  }

  await writeFile(filePath, nextContent, "utf8");
  const fileStats = await stat(filePath);
  return {
    path: toRelativeVaultPath(filePath),
    backupPath: backupPath ? toRelativeVaultPath(backupPath) : null,
    bytesWritten: fileStats.size,
    fileHash: computeContentHash(nextContent)
  };
}

function normalizeAppendContent(currentContent: string | null, contentToAppend: string): string {
  const needsLeadingNewline =
    currentContent !== null &&
    currentContent.length > 0 &&
    !currentContent.endsWith("\n") &&
    !contentToAppend.startsWith("\n");
  const withLeadingNewline = needsLeadingNewline ? `\n${contentToAppend}` : contentToAppend;
  return withLeadingNewline.endsWith("\n") ? withLeadingNewline : `${withLeadingNewline}\n`;
}

async function appendToVaultFile(
  args: AppendToFileArgs
): Promise<{ path: string; backupPath: string | null; bytesWritten: number; fileHash: string; appendedBytes: number }> {
  const relativePath = args.relativePath?.trim();
  if (!relativePath) {
    throw new Error("Path is required");
  }

  if (typeof args.content !== "string" || !args.content.length) {
    throw new Error("Content must be a non-empty string");
  }

  const filePath = resolveVaultPath(relativePath);
  let currentContent: string | null = null;
  try {
    currentContent = (await readExistingFileForEdit(filePath, args.expectedHash)).content;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      throw error;
    }
  }

  const appendedContent = normalizeAppendContent(currentContent, args.content);
  const nextContent = `${currentContent ?? ""}${appendedContent}`;
  const result = await writeEditedVaultFile(filePath, currentContent, nextContent);
  return {
    ...result,
    appendedBytes: Buffer.byteLength(appendedContent, "utf8")
  };
}

async function replaceInVaultFile(
  args: ReplaceInFileArgs
): Promise<{ path: string; backupPath: string | null; bytesWritten: number; fileHash: string; replacements: number }> {
  const relativePath = args.relativePath?.trim();
  if (!relativePath) {
    throw new Error("Path is required");
  }

  if (typeof args.search !== "string" || !args.search.length) {
    throw new Error("Search text must be a non-empty string");
  }

  if (typeof args.replacement !== "string") {
    throw new Error("Replacement must be a string");
  }

  const filePath = resolveVaultPath(relativePath);
  const { content: currentContent } = await readExistingFileForEdit(filePath, args.expectedHash);
  const matches = currentContent.split(args.search).length - 1;
  if (!matches) {
    throw new Error("Safe edit rejected: search text was not found in the file.");
  }
  if (matches > 1 && !args.replaceAll) {
    throw new Error("Safe edit rejected: search text appears multiple times. Use replaceAll=true only when every occurrence should change.");
  }

  const nextContent = args.replaceAll
    ? currentContent.split(args.search).join(args.replacement)
    : currentContent.replace(args.search, args.replacement);
  const result = await writeEditedVaultFile(filePath, currentContent, nextContent);
  return {
    ...result,
    replacements: args.replaceAll ? matches : 1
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

function stripJsonCodeFence(value: string): string {
  const trimmed = value.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fencedMatch?.[1]?.trim() ?? trimmed;
}

function extractJsonObjectText(value: string): string {
  const stripped = stripJsonCodeFence(value);
  const firstBraceIndex = stripped.indexOf("{");
  const lastBraceIndex = stripped.lastIndexOf("}");
  if (firstBraceIndex < 0 || lastBraceIndex <= firstBraceIndex) {
    return stripped;
  }

  return stripped.slice(firstBraceIndex, lastBraceIndex + 1);
}

function parseToolArguments(rawArguments: string | undefined): Record<string, unknown> {
  if (!rawArguments?.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(extractJsonObjectText(rawArguments)) as unknown;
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
    case "append_to_file":
      return {
        relativePath: getStringValue(argumentsObject, "relativePath"),
        content: getStringValue(argumentsObject, "content"),
        expectedHash: getOptionalStringValue(argumentsObject, "expectedHash")
      } as AssistantToolArgs[Name];
    case "replace_in_file":
      return {
        relativePath: getStringValue(argumentsObject, "relativePath"),
        search: getStringValue(argumentsObject, "search"),
        replacement: getStringValue(argumentsObject, "replacement"),
        expectedHash: getOptionalStringValue(argumentsObject, "expectedHash"),
        replaceAll: getOptionalBooleanValue(argumentsObject, "replaceAll")
      } as AssistantToolArgs[Name];
    case "search_in_files":
      return { query: getStringValue(argumentsObject, "query") } as AssistantToolArgs[Name];
    default:
      throw new Error(`Unsupported tool: ${name satisfies never}`);
  }
}

export const assistantToolDefinitions: AssistantToolDefinition[] = [
  {
    name: "list_dir",
    description: "List files and directories inside the vault for a relative path.",
    parameters: {
      type: "object",
      properties: {
        relativePath: {
          type: ["string", "null"],
          description: "Path relative to VAULT_ROOT. Defaults to current vault root."
        }
      },
      required: ["relativePath"],
      additionalProperties: false
    }
  },
  {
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
  },
  {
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
  },
  {
    name: "write_file",
    description:
      "Write UTF-8 text to a vault file. For existing files, expectedHash from a fresh read_file call is required. If rejected for missing or stale expectedHash, read_file again and retry with the new fileHash. Creates a .bak backup before overwriting. Large deletions are blocked unless force=true.",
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
          type: ["string", "null"],
          description: "For existing files, pass the fileHash returned by read_file."
        },
        force: {
          type: ["boolean", "null"],
          description: "Only true when the user explicitly requests a large replacement."
        }
      },
      required: ["relativePath", "content", "expectedHash", "force"],
      additionalProperties: false
    }
  },
  {
    name: "append_to_file",
    description:
      "Append UTF-8 text to a vault file. Use this for adding a small amount of new content, such as one task line. For existing files, expectedHash from a fresh read_file call is required. Creates a .bak backup before appending. The appended content is newline-terminated.",
    parameters: {
      type: "object",
      properties: {
        relativePath: {
          type: "string",
          description: "File path relative to VAULT_ROOT."
        },
        content: {
          type: "string",
          description: "Content to append. For a task, pass exactly one complete task line."
        },
        expectedHash: {
          type: ["string", "null"],
          description: "For existing files, pass the fileHash returned by read_file."
        }
      },
      required: ["relativePath", "content", "expectedHash"],
      additionalProperties: false
    }
  },
  {
    name: "replace_in_file",
    description:
      "Replace exact UTF-8 text inside a vault file. Use this for small edits to existing content. For existing files, expectedHash from a fresh read_file call is required. Creates a .bak backup before replacing.",
    parameters: {
      type: "object",
      properties: {
        relativePath: {
          type: "string",
          description: "File path relative to VAULT_ROOT."
        },
        search: {
          type: "string",
          description: "Exact text currently in the file."
        },
        replacement: {
          type: "string",
          description: "Exact replacement text."
        },
        expectedHash: {
          type: ["string", "null"],
          description: "For existing files, pass the fileHash returned by read_file."
        },
        replaceAll: {
          type: ["boolean", "null"],
          description: "Only true when every occurrence of search should be replaced."
        }
      },
      required: ["relativePath", "search", "replacement", "expectedHash", "replaceAll"],
      additionalProperties: false
    }
  },
  {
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
    case "append_to_file":
      return appendToVaultFile(parseToolInput("append_to_file", rawArguments));
    case "replace_in_file":
      return replaceInVaultFile(parseToolInput("replace_in_file", rawArguments));
    case "search_in_files":
      return searchInVaultFiles(parseToolInput("search_in_files", rawArguments));
    default:
      throw new Error(`Unsupported tool: ${name}`);
  }
}
