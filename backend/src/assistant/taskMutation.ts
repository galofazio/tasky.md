import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { Task, TaskStatus } from "../types/index.js";
import { parseTaskLine } from "../utils/taskParser.js";
import { serializeTask } from "../utils/taskSerializer.js";

const DEFAULT_VAULT_ROOT = path.resolve(process.cwd(), "..", "vault");
const TASK_FILE_NAMES = new Set(["tasks.md", "completedtasks.md"]);

const taskStatusSchema = z.enum(["pending", "inprogress", "completed"]);
const optionalStringFieldSchema = z.string().trim().nullable().optional();

const taskMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_task"),
    relativePath: z.string().trim().optional(),
    task: z.object({
      date: z.string().trim().min(1),
      title: z.string().trim().min(1),
      id: optionalStringFieldSchema,
      time: optionalStringFieldSchema,
      description: optionalStringFieldSchema,
      recurrence: optionalStringFieldSchema,
      location: optionalStringFieldSchema,
      tag: optionalStringFieldSchema,
      notePath: optionalStringFieldSchema,
      completedAt: optionalStringFieldSchema,
      status: taskStatusSchema.optional(),
      order: z.number().int().positive().optional()
    })
  }),
  z.object({
    action: z.literal("update_task"),
    relativePath: z.string().trim().optional(),
    selector: z
      .object({
        id: z.string().trim().optional(),
        date: z.string().trim().optional(),
        title: z.string().trim().optional(),
        time: z.string().trim().optional(),
        description: z.string().trim().optional(),
        recurrence: z.string().trim().optional(),
        location: z.string().trim().optional(),
        tag: z.string().trim().optional(),
        notePath: z.string().trim().optional(),
        completedAt: z.string().trim().optional(),
        status: taskStatusSchema.optional()
      })
      .refine((value) => Object.values(value).some((field) => Boolean(field)), {
        message: "selector requires at least one field"
      }),
    patch: z
      .object({
        date: z.string().trim().optional(),
        title: z.string().trim().optional(),
        time: optionalStringFieldSchema,
        description: optionalStringFieldSchema,
        recurrence: optionalStringFieldSchema,
        location: optionalStringFieldSchema,
        tag: optionalStringFieldSchema,
        notePath: optionalStringFieldSchema,
        completedAt: optionalStringFieldSchema,
        status: taskStatusSchema.optional(),
        order: z.number().int().positive().optional()
      })
      .refine((patch) => Object.keys(patch).length > 0, { message: "patch requires at least one field" })
  }),
  z.object({
    action: z.literal("delete_task"),
    relativePath: z.string().trim().optional(),
    selector: z
      .object({
        id: z.string().trim().optional(),
        date: z.string().trim().optional(),
        title: z.string().trim().optional(),
        time: z.string().trim().optional(),
        description: z.string().trim().optional(),
        recurrence: z.string().trim().optional(),
        location: z.string().trim().optional(),
        tag: z.string().trim().optional(),
        notePath: z.string().trim().optional(),
        completedAt: z.string().trim().optional(),
        status: taskStatusSchema.optional()
      })
      .refine((value) => Object.values(value).some((field) => Boolean(field)), {
        message: "selector requires at least one field"
      })
  }),
  z.object({
    action: z.literal("complete_task"),
    relativePath: z.string().trim().optional(),
    selector: z
      .object({
        id: z.string().trim().optional(),
        date: z.string().trim().optional(),
        title: z.string().trim().optional(),
        time: z.string().trim().optional(),
        description: z.string().trim().optional(),
        recurrence: z.string().trim().optional(),
        location: z.string().trim().optional(),
        tag: z.string().trim().optional(),
        notePath: z.string().trim().optional(),
        completedAt: z.string().trim().optional(),
        status: taskStatusSchema.optional()
      })
      .refine((value) => Object.values(value).some((field) => Boolean(field)), {
        message: "selector requires at least one field"
      })
  })
]);

type TaskMutationRequest = z.infer<typeof taskMutationSchema>;

type Selector = {
  id?: string;
  date?: string;
  title?: string;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
  completedAt?: string;
  status?: TaskStatus;
};

type ParsedTaskLine = {
  line: string;
  task: Task;
  index: number;
};

type TaskMutationResult = {
  action: TaskMutationRequest["action"];
  path: string;
  backupPath: string;
  targetTaskId: string;
  summary: string;
  diff: {
    beforeCount: number;
    afterCount: number;
    addedIds: string[];
    removedIds: string[];
    changedIds: string[];
  };
};

function logTaskMutation(event: string, details: Record<string, unknown>): void {
  console.log(`[assistant.task_mutation] ${event}`, details);
}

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

function resolveVaultPath(relativePath?: string): string {
  const nextRelativePath = relativePath?.trim() || "tasks.md";
  if (nextRelativePath.includes("\0")) {
    throw new Error("Invalid path");
  }

  const targetPath = path.resolve(getVaultRoot(), nextRelativePath);
  ensurePathInsideVault(targetPath);

  const fileName = path.basename(targetPath).toLowerCase();
  if (!TASK_FILE_NAMES.has(fileName)) {
    throw new Error("Task mutations are only allowed on tasks.md or completedTasks.md");
  }

  return targetPath;
}

function toRelativeVaultPath(absolutePath: string): string {
  const vaultRoot = getVaultRoot();
  const relative = path.relative(vaultRoot, absolutePath);
  return relative.split(path.sep).join("/");
}

function parseInput(rawArguments: string | undefined): TaskMutationRequest {
  if (!rawArguments?.trim()) {
    throw new Error("Invalid JSON tool arguments");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawArguments) as unknown;
  } catch {
    throw new Error("Invalid JSON tool arguments");
  }

  return taskMutationSchema.parse(parsed);
}

function parseTaskLines(lines: string[]): ParsedTaskLine[] {
  return lines
    .map((line, index) => {
      const task = parseTaskLine(line);
      if (!task) {
        return null;
      }
      return {
        line,
        task,
        index
      };
    })
    .filter((value): value is ParsedTaskLine => Boolean(value));
}

function matchesSelector(task: Task, selector: Selector): boolean {
  if (selector.id) {
    return task.id === selector.id;
  }

  if (selector.date && task.date !== selector.date) {
    return false;
  }

  if (selector.title && task.title.toLowerCase() !== selector.title.toLowerCase()) {
    return false;
  }
  if (selector.time && (task.time ?? "") !== selector.time) {
    return false;
  }
  if (selector.description && (task.description ?? "").toLowerCase() !== selector.description.toLowerCase()) {
    return false;
  }
  if (selector.recurrence && (task.recurrence ?? "").toLowerCase() !== selector.recurrence.toLowerCase()) {
    return false;
  }
  if (selector.location && (task.location ?? "").toLowerCase() !== selector.location.toLowerCase()) {
    return false;
  }
  if (selector.tag && (task.tag ?? "").toLowerCase() !== selector.tag.toLowerCase()) {
    return false;
  }
  if (selector.notePath && (task.notePath ?? "") !== selector.notePath) {
    return false;
  }
  if (selector.completedAt && (task.completedAt ?? "") !== selector.completedAt) {
    return false;
  }

  if (selector.status && task.status !== selector.status) {
    return false;
  }

  return true;
}

function resolveUniqueTaskMatch(parsedTasks: ParsedTaskLine[], selector: Selector): ParsedTaskLine {
  const matches = parsedTasks.filter(({ task }) => matchesSelector(task, selector));
  if (!matches.length) {
    throw new Error("No matching task found for selector");
  }

  if (matches.length > 1) {
    throw new Error("Selector matched multiple tasks; provide a more specific selector (id preferred)");
  }

  return matches[0];
}

function getMaxOrderForDate(tasks: ParsedTaskLine[], date: string): number {
  return tasks
    .filter((task) => task.task.date === date)
    .map((task) => task.task.order ?? 0)
    .reduce((max, value) => Math.max(max, value), 0);
}

function trimOptionalValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function withOptionalFields(baseTask: Task, source: Record<string, unknown>): Task {
  const nextTask = { ...baseTask };
  const optionalStringKeys = ["time", "description", "recurrence", "location", "tag", "notePath", "completedAt"] as const;

  for (const key of optionalStringKeys) {
    const value = source[key];
    if (typeof value !== "string" && value !== null) {
      continue;
    }
    const trimmed = typeof value === "string" ? trimOptionalValue(value) : undefined;
    if (trimmed) {
      switch (key) {
        case "time":
          nextTask.time = trimmed;
          break;
        case "description":
          nextTask.description = trimmed;
          break;
        case "recurrence":
          nextTask.recurrence = trimmed;
          break;
        case "location":
          nextTask.location = trimmed;
          break;
        case "tag":
          nextTask.tag = trimmed;
          break;
        case "notePath":
          nextTask.notePath = trimmed;
          break;
        case "completedAt":
          nextTask.completedAt = trimmed;
          break;
        default:
          break;
      }
    } else {
      switch (key) {
        case "time":
          delete nextTask.time;
          break;
        case "description":
          delete nextTask.description;
          break;
        case "recurrence":
          delete nextTask.recurrence;
          break;
        case "location":
          delete nextTask.location;
          break;
        case "tag":
          delete nextTask.tag;
          break;
        case "notePath":
          delete nextTask.notePath;
          break;
        case "completedAt":
          delete nextTask.completedAt;
          break;
        default:
          break;
      }
    }
  }

  return nextTask;
}

function buildCreateTask(request: Extract<TaskMutationRequest, { action: "create_task" }>, parsedTasks: ParsedTaskLine[]): Task {
  const id = trimOptionalValue(request.task.id ?? undefined) ?? `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const status = request.task.status ?? "pending";
  const order = request.task.order ?? getMaxOrderForDate(parsedTasks, request.task.date) + 1;

  const task: Task = {
    id,
    date: request.task.date,
    title: request.task.title,
    status,
    order
  };

  const createdTask = withOptionalFields(task, request.task);
  if (createdTask.status === "completed" && !createdTask.completedAt) {
    createdTask.completedAt = nowIso();
  }
  return createdTask;
}

function applyPatch(existingTask: Task, patch: Extract<TaskMutationRequest, { action: "update_task" }>["patch"]): Task {
  const nextTask: Task = { ...existingTask };

  if (typeof patch.date === "string" && patch.date.trim()) {
    nextTask.date = patch.date.trim();
  }
  if (typeof patch.title === "string" && patch.title.trim()) {
    nextTask.title = patch.title.trim();
  }
  if (typeof patch.status === "string") {
    nextTask.status = patch.status;
  }
  if (typeof patch.order === "number") {
    nextTask.order = patch.order;
  }

  const patchedTask = withOptionalFields(nextTask, patch);
  if (patchedTask.status === "completed" && !patchedTask.completedAt) {
    patchedTask.completedAt = nowIso();
  }
  if (patchedTask.status !== "completed") {
    delete patchedTask.completedAt;
  }
  return patchedTask;
}

function serializeLines(lines: string[]): string {
  return lines.join("\n");
}

function mapById(tasks: Task[]): Map<string, Task> {
  return new Map(tasks.map((task) => [task.id, task]));
}

function buildDiff(beforeTasks: Task[], afterTasks: Task[]): { addedIds: string[]; removedIds: string[]; changedIds: string[] } {
  const beforeById = mapById(beforeTasks);
  const afterById = mapById(afterTasks);

  const addedIds = Array.from(afterById.keys()).filter((id) => !beforeById.has(id)).sort((a, b) => a.localeCompare(b));
  const removedIds = Array.from(beforeById.keys()).filter((id) => !afterById.has(id)).sort((a, b) => a.localeCompare(b));

  const changedIds = Array.from(beforeById.keys())
    .filter((id) => afterById.has(id))
    .filter((id) => JSON.stringify(beforeById.get(id)) !== JSON.stringify(afterById.get(id)))
    .sort((a, b) => a.localeCompare(b));

  return { addedIds, removedIds, changedIds };
}

function validateMutation(
  action: TaskMutationRequest["action"],
  beforeTasks: Task[],
  afterTasks: Task[],
  targetTaskId: string
): { addedIds: string[]; removedIds: string[]; changedIds: string[] } {
  const diff = buildDiff(beforeTasks, afterTasks);

  switch (action) {
    case "create_task":
      if (diff.addedIds.length !== 1 || diff.removedIds.length !== 0 || diff.changedIds.length !== 0) {
        throw new Error("Validation failed for create_task: unrelated tasks would be modified or removed.");
      }
      if (diff.addedIds[0] !== targetTaskId) {
        throw new Error("Validation failed for create_task: created task id mismatch.");
      }
      return diff;
    case "update_task":
      if (diff.addedIds.length !== 0 || diff.removedIds.length !== 0 || diff.changedIds.length !== 1) {
        throw new Error("Validation failed for update_task: exactly one existing task must change.");
      }
      if (diff.changedIds[0] !== targetTaskId) {
        throw new Error("Validation failed for update_task: changed task does not match selector.");
      }
      return diff;
    case "delete_task":
      if (diff.addedIds.length !== 0 || diff.removedIds.length !== 1 || diff.changedIds.length !== 0) {
        throw new Error("Validation failed for delete_task: exactly one task must be removed.");
      }
      if (diff.removedIds[0] !== targetTaskId) {
        throw new Error("Validation failed for delete_task: removed task does not match selector.");
      }
      return diff;
    case "complete_task": {
      if (diff.addedIds.length !== 0 || diff.removedIds.length !== 0 || diff.changedIds.length !== 1) {
        throw new Error("Validation failed for complete_task: exactly one task must change.");
      }
      if (diff.changedIds[0] !== targetTaskId) {
        throw new Error("Validation failed for complete_task: changed task does not match selector.");
      }

      const beforeById = mapById(beforeTasks);
      const afterById = mapById(afterTasks);
      const beforeTask = beforeById.get(targetTaskId);
      const afterTask = afterById.get(targetTaskId);
      if (!beforeTask || !afterTask || afterTask.status !== "completed" || beforeTask.status === "completed") {
        throw new Error("Validation failed for complete_task: target task status transition is invalid.");
      }
      return diff;
    }
    default:
      throw new Error("Unsupported task mutation action");
  }
}

async function writeFileWithBackup(filePath: string, content: string): Promise<{ backupPath: string }> {
  const parentDirectory = path.dirname(filePath);
  await mkdir(parentDirectory, { recursive: true });

  let existingContent = "";
  try {
    existingContent = await readFile(filePath, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      throw error;
    }
  }

  const backupPath = `${filePath}.bak`;
  await writeFile(backupPath, existingContent, "utf8");
  await writeFile(filePath, content, "utf8");
  return { backupPath };
}

function ensureTrailingNewline(content: string): string {
  if (!content) {
    return "";
  }
  return content.endsWith("\n") ? content : `${content}\n`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function contentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function trimTrailingEmptyLines(lines: string[]): string[] {
  const nextLines = [...lines];
  while (nextLines.length && !nextLines[nextLines.length - 1].trim()) {
    nextLines.pop();
  }
  return nextLines;
}

export async function executeTaskMutation(rawArguments: string | undefined): Promise<TaskMutationResult> {
  let requestForLogging: TaskMutationRequest | null = null;
  let relativePathForLogging = "unknown";

  try {
    const request = parseInput(rawArguments);
    requestForLogging = request;
    const filePath = resolveVaultPath(request.relativePath);
    const relativePath = toRelativeVaultPath(filePath);
    relativePathForLogging = relativePath;
    logTaskMutation("received", {
      action: request.action,
      path: relativePath
    });
    let content = "";

    try {
      content = await readFile(filePath, "utf8");
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") {
        throw error;
      }
    }

    const lines = trimTrailingEmptyLines(content ? content.split(/\r?\n/) : []);
    const parsedBefore = parseTaskLines(lines);
    const beforeTasks = parsedBefore.map((item) => item.task);
    logTaskMutation("loaded_file", {
      action: request.action,
      path: relativePath,
      beforeCount: beforeTasks.length
    });

    const nextLines = [...lines];
    let targetTaskId = "";
    let summary = "";

    switch (request.action) {
      case "create_task": {
        const createdTask = buildCreateTask(request, parsedBefore);
        targetTaskId = createdTask.id;
        nextLines.push(serializeTask(createdTask));
        summary = `Created task "${createdTask.title}" on ${createdTask.date}.`;
        break;
      }
      case "update_task": {
        const target = resolveUniqueTaskMatch(parsedBefore, request.selector);
        const updatedTask = applyPatch(target.task, request.patch);
        targetTaskId = target.task.id;
        nextLines[target.index] = serializeTask(updatedTask);
        summary = `Updated task "${updatedTask.title}" (${updatedTask.id}).`;
        break;
      }
      case "delete_task": {
        const target = resolveUniqueTaskMatch(parsedBefore, request.selector);
        targetTaskId = target.task.id;
        nextLines.splice(target.index, 1);
        summary = `Deleted task "${target.task.title}" (${target.task.id}).`;
        break;
      }
      case "complete_task": {
        const target = resolveUniqueTaskMatch(parsedBefore, request.selector);
        const completedTask: Task = {
          ...target.task,
          status: "completed",
          completedAt: target.task.completedAt ?? nowIso()
        };
        targetTaskId = target.task.id;
        nextLines[target.index] = serializeTask(completedTask);
        summary = `Completed task "${completedTask.title}" (${completedTask.id}).`;
        break;
      }
      default:
        throw new Error("Unsupported task mutation action");
    }

    const parsedAfter = parseTaskLines(nextLines);
    const afterTasks = parsedAfter.map((item) => item.task);
    const diff = validateMutation(request.action, beforeTasks, afterTasks, targetTaskId);
    logTaskMutation("validated", {
      action: request.action,
      path: relativePath,
      targetTaskId,
      addedIds: diff.addedIds,
      removedIds: diff.removedIds,
      changedIds: diff.changedIds
    });
    const nextContent = ensureTrailingNewline(serializeLines(nextLines).replace(/\n{3,}/g, "\n\n"));

    if (contentHash(content) === contentHash(nextContent)) {
      logTaskMutation("rejected_noop", {
        action: request.action,
        path: relativePath,
        targetTaskId
      });
      throw new Error("Task mutation produced no changes.");
    }

    const { backupPath } = await writeFileWithBackup(filePath, nextContent);
    logTaskMutation("written", {
      action: request.action,
      path: relativePath,
      backupPath: toRelativeVaultPath(backupPath),
      targetTaskId,
      beforeCount: beforeTasks.length,
      afterCount: afterTasks.length
    });

    return {
      action: request.action,
      path: toRelativeVaultPath(filePath),
      backupPath: toRelativeVaultPath(backupPath),
      targetTaskId,
      summary,
      diff: {
        beforeCount: beforeTasks.length,
        afterCount: afterTasks.length,
        addedIds: diff.addedIds,
        removedIds: diff.removedIds,
        changedIds: diff.changedIds
      }
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected mutation error";
    logTaskMutation("failed", {
      action: requestForLogging?.action ?? "unknown",
      path: relativePathForLogging,
      error: message
    });
    throw error;
  }
}
