import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getAssistantVaultRoot } from "../../shared/config/environment.js";
import { getEffectiveTaskStatus, parseTaskLine, type Task } from "../tasks/index.js";
import type { ResolvedDateReference, RuntimeTemporalContext } from "./runtimeContext.js";

const IGNORED_DIRECTORY_NAMES = new Set([".git", "node_modules"]);
const TASK_LINE_PATTERN = /^\s*-\s\[[ x]\]\sdate=\d{4}-\d{2}-\d{2}\s\|/m;

export type ParsedTaskEvidence = Task & {
  sourcePath: string;
  sourceLine: number;
};

export type DeterministicScheduleEvidence = {
  resolvedDates: ResolvedDateReference[];
  searchedFiles: string[];
  matchedTasks: ParsedTaskEvidence[];
};

function getVaultRoot(): string {
  return getAssistantVaultRoot();
}

function toRelativeVaultPath(absolutePath: string): string {
  return path.relative(getVaultRoot(), absolutePath).split(path.sep).join("/");
}

function isScheduleLookupIntent(message: string): boolean {
  const text = message.toLowerCase();
  const hasScheduleWords = /\b(task|tasks|schedule|due|agenda|calendar|what do i have|do i have|show|list)\b/.test(text);
  const hasEditWords = /\b(add|create|update|delete|remove|edit|move|complete|reopen|rename)\b/.test(text);
  return hasScheduleWords && !hasEditWords;
}

async function collectMarkdownFiles(startDirectoryPath: string): Promise<string[]> {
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
    if (entry.isDirectory()) {
      files.push(...(await collectMarkdownFiles(entryPath)));
      continue;
    }

    if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(entryPath);
    }
  }

  return files;
}

async function locateTaskFiles(): Promise<string[]> {
  const vaultRoot = getVaultRoot();
  const markdownFiles = await collectMarkdownFiles(vaultRoot);
  const prioritized = markdownFiles.filter((filePath) =>
    ["tasks.md", "completedtasks.md"].includes(path.basename(filePath).toLowerCase())
  );

  const discovered: string[] = [];
  for (const filePath of markdownFiles) {
    if (prioritized.includes(filePath)) {
      continue;
    }

    try {
      const content = await readFile(filePath, "utf8");
      if (TASK_LINE_PATTERN.test(content)) {
        discovered.push(filePath);
      }
    } catch {
      continue;
    }
  }

  return [...prioritized, ...discovered];
}

function isTaskInDateReference(taskDate: string, reference: ResolvedDateReference): boolean {
  if (!reference.endDate) {
    return taskDate === reference.startDate;
  }
  return taskDate >= reference.startDate && taskDate <= reference.endDate;
}

function isTaskMatchingResolvedDates(taskDate: string, resolvedDates: ResolvedDateReference[]): boolean {
  return resolvedDates.some((reference) => isTaskInDateReference(taskDate, reference));
}

async function parseTasksFromFile(filePath: string): Promise<ParsedTaskEvidence[]> {
  const content = await readFile(filePath, "utf8");
  const relativePath = toRelativeVaultPath(filePath);

  return content
    .split(/\r?\n/)
    .map((line, index) => {
      const parsedTask = parseTaskLine(line);
      if (!parsedTask) {
        return null;
      }

      return {
        ...parsedTask,
        sourcePath: relativePath,
        sourceLine: index + 1
      };
    })
    .filter((task): task is ParsedTaskEvidence => Boolean(task));
}

function compareTaskEvidence(a: ParsedTaskEvidence, b: ParsedTaskEvidence): number {
  const byDate = a.date.localeCompare(b.date);
  if (byDate !== 0) {
    return byDate;
  }
  const orderA = Number.isInteger(a.order) ? (a.order as number) : Number.MAX_SAFE_INTEGER;
  const orderB = Number.isInteger(b.order) ? (b.order as number) : Number.MAX_SAFE_INTEGER;
  return orderA - orderB || a.title.localeCompare(b.title);
}

export async function queryDeterministicScheduleEvidence(
  message: string,
  temporalContext: RuntimeTemporalContext
): Promise<DeterministicScheduleEvidence | null> {
  if (!temporalContext.resolvedDates.length) {
    return null;
  }

  if (!isScheduleLookupIntent(message)) {
    return null;
  }

  const taskFiles = await locateTaskFiles();
  if (!taskFiles.length) {
    return {
      resolvedDates: temporalContext.resolvedDates,
      searchedFiles: [],
      matchedTasks: []
    };
  }

  const parsedByFile = await Promise.all(
    taskFiles.map(async (filePath) => {
      try {
        return await parseTasksFromFile(filePath);
      } catch {
        return [];
      }
    })
  );

  const allParsedTasks = parsedByFile.flat();
  const includeArchived = /\b(archiv(?:e|ed|es)?|history|historical)\b/i.test(message);
  const now = new Date(temporalContext.nowIso);
  const matchedTasks = allParsedTasks
    .filter((task) => isTaskMatchingResolvedDates(task.date, temporalContext.resolvedDates))
    .filter((task) => includeArchived || getEffectiveTaskStatus(task, now, temporalContext.timezone) !== "archived")
    .sort(compareTaskEvidence);

  return {
    resolvedDates: temporalContext.resolvedDates,
    searchedFiles: taskFiles.map(toRelativeVaultPath),
    matchedTasks
  };
}

export function buildScheduleEvidenceInstruction(evidence: DeterministicScheduleEvidence): string {
  return [
    "Deterministic schedule evidence (authoritative for this request):",
    JSON.stringify(evidence, null, 2),
    "Rules for this reply:",
    "- Use this evidence as source of truth.",
    "- Mention resolved absolute date(s).",
    "- If matchedTasks has entries, do not claim there are no tasks.",
    "- If matchedTasks is empty, clearly say no matching tasks were found in searchedFiles."
  ].join("\n");
}

export function buildFallbackScheduleAnswer(evidence: DeterministicScheduleEvidence): string {
  const resolvedLabel = evidence.resolvedDates
    .map((reference) =>
      reference.endDate
        ? `${reference.label} (${reference.startDate} to ${reference.endDate})`
        : `${reference.label} (${reference.startDate})`
    )
    .join(", ");

  if (!evidence.matchedTasks.length) {
    return `I checked your task files for ${resolvedLabel} and found no matching tasks.`;
  }

  const lines = evidence.matchedTasks.map((task) => {
    const time = task.time ? ` at ${task.time}` : "";
    return `- ${task.date}${time}: ${task.title} (${task.status}) [${task.sourcePath}:${task.sourceLine}]`;
  });

  return [`For ${resolvedLabel}, I found:`, ...lines].join("\n");
}

function formatTaskDisplayDate(dateIso: string): string {
  const date = new Date(`${dateIso}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function formatTaskLine(task: ParsedTaskEvidence): string {
  return `${task.title} (${formatTaskDisplayDate(task.date)}): ${task.status}`;
}

function formatResolvedDateLabel(reference: ResolvedDateReference): string {
  if (reference.endDate) {
    return `${reference.label} (${reference.startDate} to ${reference.endDate})`;
  }
  return `${reference.label} (${reference.startDate})`;
}

export function buildStandardizedScheduleAnswer(evidence: DeterministicScheduleEvidence): string {
  if (!evidence.matchedTasks.length) {
    const resolvedLabel = evidence.resolvedDates.map(formatResolvedDateLabel).join(", ");
    return `No tasks found for ${resolvedLabel}.`;
  }

  if (evidence.matchedTasks.length === 1) {
    const task = evidence.matchedTasks[0];
    return [
      formatTaskLine(task),
      `- Description: ${task.description?.trim() || "-"}`,
      `- Tag: ${task.tag?.trim() || "-"}`,
      `- Priority: ${task.priority ?? "medium"}`
    ].join("\n");
  }

  return evidence.matchedTasks.map((task) => `- ${formatTaskLine(task)}`).join("\n");
}
