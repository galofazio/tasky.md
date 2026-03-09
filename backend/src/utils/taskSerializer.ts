import type { Task } from "../types/index.js";

const orderedKeys: Array<keyof Task> = [
  "date",
  "title",
  "time",
  "description",
  "recurrence",
  "location",
  "tag",
  "notePath",
  "id"
];

export function serializeTask(task: Task): string {
  const prefix = task.status === "completed" ? "- [x] " : "- [ ] ";
  const parts: string[] = [];

  for (const key of orderedKeys) {
    const value = task[key];
    if (typeof value === "string" && value.trim()) {
      parts.push(`${key}=${value}`);
    }
  }

  if (task.status === "completed" && task.completedAt) {
    parts.push(`completedAt=${task.completedAt}`);
  }

  return `${prefix}${parts.join(" | ")}`;
}
