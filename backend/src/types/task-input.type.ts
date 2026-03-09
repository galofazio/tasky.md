import type { TaskStatus } from "./task-status.type.js";

export type TaskInput = {
  date: string;
  title: string;
  status?: TaskStatus;
  order?: number;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
};
