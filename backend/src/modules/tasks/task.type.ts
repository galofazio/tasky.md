import type { TaskStatus } from "./task-status.type.js";
import type { TaskPriority } from "./task-priority.type.js";

export type Task = {
  id: string;
  date: string;
  title: string;
  order?: number;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
  completedAt?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  effectiveStatus?: TaskStatus | "archived";
};
