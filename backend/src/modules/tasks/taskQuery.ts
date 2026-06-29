import { toLocalDateString } from "./dateUtil.js";
import type { EffectiveTaskStatus, TaskQuery } from "./task-query.type.js";
import type { Task } from "./task.type.js";

const PRIORITY_RANK = { low: 1, medium: 2, high: 3 } as const;
const STATUS_RANK: Record<EffectiveTaskStatus, number> = {
  pending: 1,
  inprogress: 2,
  completed: 3,
  archived: 4
};

function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

function dateStringInTimeZone(date: Date, timeZone?: string): string {
  if (!timeZone) {
    return toLocalDateString(date);
  }
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);
  } catch {
    return toLocalDateString(date);
  }
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function getEffectiveTaskStatus(task: Task, now = new Date(), timeZone = process.env.USER_TIMEZONE): EffectiveTaskStatus {
  if (task.status !== "completed") {
    return task.status;
  }

  if (!task.completedAt) {
    return "archived";
  }

  const completedDate = new Date(task.completedAt);
  if (Number.isNaN(completedDate.getTime())) {
    return "archived";
  }

  return dateStringInTimeZone(completedDate, timeZone) === dateStringInTimeZone(now, timeZone) ? "completed" : "archived";
}

function matchesText(task: Task, query: string | undefined): boolean {
  if (!query) {
    return true;
  }
  const haystack = [task.title, task.description, task.tag, task.location]
    .filter((value): value is string => Boolean(value))
    .map(normalizeSearchText)
    .join("\n");
  return haystack.includes(normalizeSearchText(query));
}

function matchesDate(task: Task, query: TaskQuery): boolean {
  if (query.date && task.date !== query.date) {
    return false;
  }
  if (query.year !== undefined && !task.date.startsWith(`${query.year}-`)) {
    return false;
  }
  if (query.month !== undefined && !task.date.startsWith(`${query.year}-${String(query.month).padStart(2, "0")}-`)) {
    return false;
  }
  if (query.dateFrom && task.date < query.dateFrom) {
    return false;
  }
  return !(query.dateTo && task.date > query.dateTo);
}

function matchesQuery(task: Task, query: TaskQuery, now: Date): boolean {
  const effectiveStatus = getEffectiveTaskStatus(task, now);
  const priority = task.priority ?? "medium";
  const normalizedTag = task.tag?.toLocaleLowerCase();

  return (
    matchesText(task, query.q) &&
    matchesDate(task, query) &&
    (!query.statuses?.length || query.statuses.includes(effectiveStatus)) &&
    (!query.priorities?.length || query.priorities.includes(priority)) &&
    (!query.tags?.length || query.tags.some((tag) => tag.toLocaleLowerCase() === normalizedTag))
  );
}

function compareTasks(a: Task, b: Task, query: TaskQuery): number {
  const sort = query.sort ?? "date";
  let comparison = 0;

  if (sort === "priority") {
    comparison = PRIORITY_RANK[a.priority ?? "medium"] - PRIORITY_RANK[b.priority ?? "medium"];
  } else if (sort === "status") {
    comparison = STATUS_RANK[a.effectiveStatus ?? a.status] - STATUS_RANK[b.effectiveStatus ?? b.status];
  } else if (sort === "tag") {
    comparison = (a.tag ?? "\uffff").localeCompare(b.tag ?? "\uffff", undefined, { sensitivity: "base" });
  } else {
    comparison = a.date.localeCompare(b.date);
  }

  const defaultDirection = sort === "priority" ? "desc" : "asc";
  const directedComparison = (query.direction ?? defaultDirection) === "desc" ? -comparison : comparison;
  return directedComparison || a.date.localeCompare(b.date) || (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

export function queryTasks(tasks: Task[], query: TaskQuery = {}, now = new Date()): Task[] {
  return tasks
    .map((task) => ({
      ...task,
      priority: task.priority ?? "medium",
      effectiveStatus: getEffectiveTaskStatus(task, now)
    }))
    .filter((task) => matchesQuery(task, query, now))
    .sort((a, b) => compareTasks(a, b, query));
}

export function countTasksByEffectiveStatus(tasks: Task[]): Record<EffectiveTaskStatus, number> {
  const counts: Record<EffectiveTaskStatus, number> = { pending: 0, inprogress: 0, completed: 0, archived: 0 };
  for (const task of tasks) {
    counts[task.effectiveStatus ?? task.status] += 1;
  }
  return counts;
}
