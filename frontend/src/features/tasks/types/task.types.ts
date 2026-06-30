export type TaskStatus = "pending" | "inprogress" | "completed";
export type EffectiveTaskStatus = TaskStatus | "archived";
export type TaskPriority = "low" | "medium" | "high";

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
  effectiveStatus?: EffectiveTaskStatus;
};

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

export type InlineTaskDraft = {
  title: string;
  priority: TaskPriority;
  tag?: string;
};

export type WeekResponse = {
  overdue: Task[];
  days: Array<{ date: string; tasks: Task[] }>;
};

export type DayTasksResponse = {
  date: string;
  pending: Task[];
  completed: Task[];
};

export type OverdueResponse = {
  tasks: Task[];
};

export type MonthResponse = {
  year: number;
  month: number;
  tasks: Task[];
};

export type AllTasksResponse = {
  tasks: Task[];
  pending: Task[];
  completed: Task[];
  archived: Task[];
  counts: Record<EffectiveTaskStatus, number>;
};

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
  sort?: "date" | "priority" | "status" | "tag";
  direction?: "asc" | "desc";
};

export type TaskGroupBy = "none" | "tag" | "status";
