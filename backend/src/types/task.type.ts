import type { TaskStatus } from "./task-status.type.js";

export type Task = {
  id: string;
  date: string;
  title: string;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
  completedAt?: string;
  status: TaskStatus;
};
