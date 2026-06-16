import type { Task } from "./task.type.js";

export type TaskAuditAction = "created" | "updated" | "deleted" | "completed" | "reopened";

export type TaskAuditEventInput = {
  action: TaskAuditAction;
  taskId: string;
  before: Task | null;
  after: Task | null;
  details?: Record<string, unknown>;
};

export type TaskAuditEvent = TaskAuditEventInput & {
  timestamp: string;
};
