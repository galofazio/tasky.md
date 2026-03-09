import type { Task, TaskInput } from "../types/index.js";
import { toLocalDateString } from "../utils/dateUtil.js";
import { taskInputSchema } from "../utils/validatorsUtil.js";
import { readCompletedTasks, readPendingTasks, writeCompletedTasks, writePendingTasks } from "./file.service.js";

function comparePendingBySchedule(a: Task, b: Task): number {
  return a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title);
}

function compareCompletedByTime(a: Task, b: Task): number {
  return (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.title.localeCompare(b.title);
}

function createTaskId(): string {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeTask(task: Task): Task {
  const normalized: Task = {
    id: task.id,
    date: task.date,
    title: task.title,
    status: task.status
  };

  for (const key of ["time", "description", "recurrence", "location", "tag", "notePath", "completedAt"] as const) {
    const value = task[key];
    if (value) {
      normalized[key] = value;
    }
  }

  return normalized;
}

function normalizeAndSortPendingTasks(tasks: Task[]): Task[] {
  return tasks.sort(comparePendingBySchedule).map(normalizeTask);
}

function normalizeAndSortCompletedTasks(tasks: Task[]): Task[] {
  return tasks.sort(compareCompletedByTime).map(normalizeTask);
}

function buildNextSevenDates(today: Date): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return toLocalDateString(date);
  });
}

function getPendingTasksForDate(tasks: Task[], date: string): Task[] {
  return tasks.filter((task) => task.date === date);
}

function getCompletedTasksForDate(tasks: Task[], date: string): Task[] {
  return tasks.filter((task) => task.date === date);
}

function createPendingTaskFromInput(input: TaskInput): Task {
  return {
    ...input,
    id: createTaskId(),
    status: "pending"
  };
}

function ensurePendingTaskIndex(index: number): void {
  if (index === -1) {
    throw new Error("Pending task not found");
  }
}

function ensureCompletedTaskIndex(index: number): void {
  if (index === -1) {
    throw new Error("Completed task not found");
  }
}

function buildUpdatedPendingTask(currentTask: Task, id: string, input: TaskInput): Task {
  const updatedTask: Task = {
    ...currentTask,
    ...input,
    id,
    status: "pending"
  };
  delete updatedTask.completedAt;
  return updatedTask;
}

function buildCompletedTask(task: Task): Task {
  return {
    ...task,
    status: "completed",
    completedAt: new Date().toISOString()
  };
}

function buildReopenedTask(task: Task): Task {
  const reopenedTask: Task = {
    ...task,
    status: "pending"
  };
  delete reopenedTask.completedAt;
  return reopenedTask;
}

async function getPendingAndCompletedTasks(): Promise<{ pending: Task[]; completed: Task[] }> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);
  return { pending, completed };
}

export async function getAllTasks(): Promise<{ pending: Task[]; completed: Task[] }> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  return {
    pending: normalizeAndSortPendingTasks(pending),
    completed: normalizeAndSortCompletedTasks(completed)
  };
}

export async function getWeekTasks(today = new Date()): Promise<{
  overdue: Task[];
  days: Array<{ date: string; tasks: Task[] }>;
}> {
  const normalizedPendingTasks = normalizeAndSortPendingTasks(await readPendingTasks());
  const todayDate = toLocalDateString(today);
  const weekDates = buildNextSevenDates(today);

  return {
    overdue: normalizedPendingTasks.filter((task) => task.date < todayDate),
    days: weekDates.map((date) => ({
      date,
      tasks: getPendingTasksForDate(normalizedPendingTasks, date)
    }))
  };
}

export async function getOverdueTasks(today = new Date()): Promise<Task[]> {
  const normalizedPendingTasks = normalizeAndSortPendingTasks(await readPendingTasks());
  const todayDate = toLocalDateString(today);
  return normalizedPendingTasks.filter((task) => task.date < todayDate);
}

export async function getTasksForDate(date: string): Promise<{ date: string; pending: Task[]; completed: Task[] }> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const normalizedPendingTasks = normalizeAndSortPendingTasks(pending);
  const normalizedCompletedTasks = normalizeAndSortCompletedTasks(completed);

  return {
    date,
    pending: getPendingTasksForDate(normalizedPendingTasks, date),
    completed: getCompletedTasksForDate(normalizedCompletedTasks, date)
  };
}

export async function getMonthTasks(year: number, month: number): Promise<{ year: number; month: number; tasks: Task[] }> {
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const normalizedPendingTasks = normalizeAndSortPendingTasks(await readPendingTasks());

  return {
    year,
    month,
    tasks: normalizedPendingTasks.filter((task) => task.date.startsWith(monthPrefix))
  };
}

export async function createTask(input: TaskInput): Promise<Task> {
  const validInput = taskInputSchema.parse(input);
  const pendingTasks = await readPendingTasks();
  const task = createPendingTaskFromInput(validInput);

  pendingTasks.push(task);
  await writePendingTasks(pendingTasks.sort(comparePendingBySchedule));

  return normalizeTask(task);
}

export async function updateTask(id: string, input: TaskInput): Promise<Task> {
  const validInput = taskInputSchema.parse(input);
  const pendingTasks = await readPendingTasks();
  const taskIndex = pendingTasks.findIndex((task) => task.id === id);

  ensurePendingTaskIndex(taskIndex);

  const updatedTask = buildUpdatedPendingTask(pendingTasks[taskIndex], id, validInput);
  pendingTasks[taskIndex] = updatedTask;

  await writePendingTasks(pendingTasks.sort(comparePendingBySchedule));

  return normalizeTask(updatedTask);
}

export async function deleteTask(id: string): Promise<void> {
  const pendingTasks = await readPendingTasks();
  const nextPendingTasks = pendingTasks.filter((task) => task.id !== id);

  if (nextPendingTasks.length === pendingTasks.length) {
    throw new Error("Pending task not found");
  }

  await writePendingTasks(nextPendingTasks.sort(comparePendingBySchedule));
}

export async function completeTask(id: string): Promise<Task> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const pendingTaskIndex = pending.findIndex((task) => task.id === id);

  ensurePendingTaskIndex(pendingTaskIndex);

  const [taskToComplete] = pending.splice(pendingTaskIndex, 1);
  const completedTask = buildCompletedTask(taskToComplete);

  completed.push(completedTask);

  await Promise.all([
    writePendingTasks(pending.sort(comparePendingBySchedule)),
    writeCompletedTasks(completed.sort(compareCompletedByTime))
  ]);

  return normalizeTask(completedTask);
}

export async function reopenTask(id: string): Promise<Task> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const completedTaskIndex = completed.findIndex((task) => task.id === id);

  ensureCompletedTaskIndex(completedTaskIndex);

  const [taskToReopen] = completed.splice(completedTaskIndex, 1);
  const reopenedTask = buildReopenedTask(taskToReopen);

  pending.push(reopenedTask);

  await Promise.all([
    writePendingTasks(pending.sort(comparePendingBySchedule)),
    writeCompletedTasks(completed.sort(compareCompletedByTime))
  ]);

  return normalizeTask(reopenedTask);
}
