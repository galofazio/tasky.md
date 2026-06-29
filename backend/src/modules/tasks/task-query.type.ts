import type { TaskPriority } from "./task-priority.type.js";

export type EffectiveTaskStatus = "pending" | "inprogress" | "completed" | "archived";
export type TaskSort = "date" | "priority" | "status" | "tag";
export type SortDirection = "asc" | "desc";

export type TaskQuery = {
  q?: string;
  statuses?: EffectiveTaskStatus[];
  priorities?: TaskPriority[];
  tags?: string[];
  date?: string;
  year?: number;
  month?: number;
  dateFrom?: string;
  dateTo?: string;
  sort?: TaskSort;
  direction?: SortDirection;
};
