import type { TaskStatus } from "./task-status.type.js";
import type { Task } from "./task.type.js";

const OPTIONAL_STRING_KEYS = new Set([
  "time",
  "description",
  "recurrence",
  "location",
  "tag",
  "notePath",
  "completedAt"
]);

function normalizeLine(line: string): { status: TaskStatus; body: string } | null {
  const trimmed = line.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("- [ ] ")) {
    return { status: "pending", body: trimmed.slice(6) };
  }

  if (trimmed.startsWith("- [x] ")) {
    return { status: "completed", body: trimmed.slice(6) };
  }

  return null;
}

function parseEntriesFromTaskBody(body: string): Map<string, string> {
  const segments = body.split(" | ");
  const entries = new Map<string, string>();

  for (const segment of segments) {
    const separatorIndex = segment.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const rawKey = segment.slice(0, separatorIndex).trim();
    const key = rawKey === "tags" ? "tag" : rawKey;
    const value = segment.slice(separatorIndex + 1).trim();
    if (!value) {
      continue;
    }

    entries.set(key, value);
  }

  return entries;
}

function parseOrderValue(entries: Map<string, string>): number | undefined {
  const rawOrder = entries.get("order");
  if (!rawOrder) {
    return undefined;
  }

  const parsedOrder = Number(rawOrder);
  if (!Number.isInteger(parsedOrder) || parsedOrder < 1) {
    return undefined;
  }

  return parsedOrder;
}

function parseStatusValue(entries: Map<string, string>): TaskStatus | undefined {
  const rawStatus = entries.get("status");
  if (!rawStatus) {
    return undefined;
  }

  if (rawStatus === "pending" || rawStatus === "inprogress" || rawStatus === "completed") {
    return rawStatus;
  }

  return undefined;
}

function parsePriorityValue(entries: Map<string, string>): Task["priority"] {
  const priority = entries.get("priority");
  return priority === "low" || priority === "high" || priority === "medium" ? priority : "medium";
}

function resolveTaskStatus(
  checkboxStatus: TaskStatus,
  parsedStatus: TaskStatus | undefined
): TaskStatus {
  if (checkboxStatus === "completed") {
    return "completed";
  }

  return parsedStatus ?? "pending";
}

function addOptionalStringFields(task: Task, entries: Map<string, string>): void {
  for (const key of OPTIONAL_STRING_KEYS) {
    const value = entries.get(key);
    if (!value) {
      continue;
    }

    switch (key) {
      case "time":
        task.time = value;
        break;
      case "description":
        task.description = value;
        break;
      case "recurrence":
        task.recurrence = value;
        break;
      case "location":
        task.location = value;
        break;
      case "tag":
        task.tag = value;
        break;
      case "notePath":
        task.notePath = value;
        break;
      case "completedAt":
        task.completedAt = value;
        break;
      default:
        break;
    }
  }
}

export function parseTaskLine(line: string): Task | null {
  const normalized = normalizeLine(line);
  if (!normalized) {
    return null;
  }

  const entries = parseEntriesFromTaskBody(normalized.body);
  const id = entries.get("id");
  const date = entries.get("date");
  const title = entries.get("title");

  if (!id || !date || !title) {
    return null;
  }

  const task: Task = {
    id,
    date,
    title,
    status: resolveTaskStatus(normalized.status, parseStatusValue(entries)),
    priority: parsePriorityValue(entries)
  };

  const order = parseOrderValue(entries);
  if (typeof order === "number") {
    task.order = order;
  }

  addOptionalStringFields(task, entries);

  return task;
}
