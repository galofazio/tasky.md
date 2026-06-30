import type { Task } from "./task.type.js";

const orderedStringKeys: Array<keyof Task> = [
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

function getSerializedOrder(task: Task): string | null {
  if (!Number.isInteger(task.order) || (task.order ?? 0) < 1) {
    return null;
  }

  return `order=${task.order}`;
}

function getSerializedStatus(task: Task): string {
  return `status=${task.status}`;
}

export function serializeTask(task: Task): string {
  const prefix = task.status === "completed" ? "- [x] " : "- [ ] ";
  const parts: string[] = [];

  for (const key of orderedStringKeys) {
    const value = task[key];
    if (typeof value === "string" && value.trim()) {
      parts.push(`${key}=${value}`);
    }

    if (key === "date") {
      parts.push(getSerializedStatus(task));
      parts.push(`priority=${task.priority ?? "medium"}`);
      const serializedOrder = getSerializedOrder(task);
      if (serializedOrder) {
        parts.push(serializedOrder);
      }
    }
  }

  if (task.status === "completed" && task.completedAt) {
    parts.push(`completedAt=${task.completedAt}`);
  }

  return `${prefix}${parts.join(" | ")}`;
}
