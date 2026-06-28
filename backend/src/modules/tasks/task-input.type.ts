import type { TaskStatus } from "./task-status.type.js";
import type { TaskPriority } from "./task-priority.type.js";

export type TaskInput = {
  date: string;
  title: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  order?: number;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
};
