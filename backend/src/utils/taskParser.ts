import type { Task, TaskStatus } from "../types/index.js";

const OPTIONAL_KEYS = new Set([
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

export function parseTaskLine(line: string): Task | null {
  const normalized = normalizeLine(line);
  if (!normalized) {
    return null;
  }

  const segments = normalized.body.split(" | ");
  const entries = new Map<string, string>();

  for (const segment of segments) {
    const separatorIndex = segment.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const key = segment.slice(0, separatorIndex).trim();
    const value = segment.slice(separatorIndex + 1).trim();
    if (!value) {
      continue;
    }
    entries.set(key, value);
  }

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
    status: normalized.status
  };

  for (const key of OPTIONAL_KEYS) {
    const value = entries.get(key);
    if (value) {
      (task as Record<string, string>)[key] = value;
    }
  }

  return task;
}
