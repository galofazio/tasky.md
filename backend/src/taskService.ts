import { readCompletedTasks, readPendingTasks, writeCompletedTasks, writePendingTasks } from "./fileService.js";
import type { Task, TaskInput } from "./types.js";
import { taskInputSchema } from "./validators.js";

function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function comparePending(a: Task, b: Task): number {
  return a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title);
}

function compareCompleted(a: Task, b: Task): number {
  return (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.title.localeCompare(b.title);
}

function generateId(): string {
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

export async function getAllTasks(): Promise<{ pending: Task[]; completed: Task[] }> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);
  return {
    pending: pending.sort(comparePending).map(normalizeTask),
    completed: completed.sort(compareCompleted).map(normalizeTask)
  };
}

export async function getWeekTasks(today = new Date()): Promise<{
  overdue: Task[];
  days: Array<{ date: string; tasks: Task[] }>;
}> {
  const pending = (await readPendingTasks()).sort(comparePending).map(normalizeTask);
  const todayDate = toLocalDateString(today);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return toLocalDateString(date);
  });

  return {
    overdue: pending.filter((task) => task.date < todayDate),
    days: days.map((date) => ({
      date,
      tasks: pending.filter((task) => task.date === date)
    }))
  };
}

export async function getOverdueTasks(today = new Date()): Promise<Task[]> {
  const pending = (await readPendingTasks()).sort(comparePending).map(normalizeTask);
  const todayDate = toLocalDateString(today);
  return pending.filter((task) => task.date < todayDate);
}

export async function getTasksForDate(date: string): Promise<{ date: string; pending: Task[]; completed: Task[] }> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);

  return {
    date,
    pending: pending.filter((task) => task.date === date).sort(comparePending).map(normalizeTask),
    completed: completed.filter((task) => task.date === date).sort(compareCompleted).map(normalizeTask)
  };
}

export async function getMonthTasks(year: number, month: number): Promise<{ year: number; month: number; tasks: Task[] }> {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  const tasks = (await readPendingTasks())
    .filter((task) => task.date.startsWith(prefix))
    .sort(comparePending)
    .map(normalizeTask);

  return { year, month, tasks };
}

export async function createTask(input: TaskInput): Promise<Task> {
  const payload = taskInputSchema.parse(input);
  const tasks = await readPendingTasks();
  const task: Task = {
    ...payload,
    id: generateId(),
    status: "pending"
  };
  tasks.push(task);
  tasks.sort(comparePending);
  await writePendingTasks(tasks);
  return normalizeTask(task);
}

export async function updateTask(id: string, input: TaskInput): Promise<Task> {
  const payload = taskInputSchema.parse(input);
  const tasks = await readPendingTasks();
  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    throw new Error("Pending task not found");
  }

  const updated: Task = {
    ...tasks[index],
    ...payload,
    id,
    status: "pending"
  };
  delete updated.completedAt;

  tasks[index] = updated;
  tasks.sort(comparePending);
  await writePendingTasks(tasks);
  return normalizeTask(updated);
}

export async function deleteTask(id: string): Promise<void> {
  const tasks = await readPendingTasks();
  const nextTasks = tasks.filter((task) => task.id !== id);
  if (nextTasks.length === tasks.length) {
    throw new Error("Pending task not found");
  }
  await writePendingTasks(nextTasks.sort(comparePending));
}

export async function completeTask(id: string): Promise<Task> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);
  const index = pending.findIndex((task) => task.id === id);
  if (index === -1) {
    throw new Error("Pending task not found");
  }

  const [task] = pending.splice(index, 1);
  const completedTask: Task = {
    ...task,
    status: "completed",
    completedAt: new Date().toISOString()
  };

  completed.push(completedTask);
  await Promise.all([
    writePendingTasks(pending.sort(comparePending)),
    writeCompletedTasks(completed.sort(compareCompleted))
  ]);

  return normalizeTask(completedTask);
}

export async function reopenTask(id: string): Promise<Task> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);
  const index = completed.findIndex((task) => task.id === id);
  if (index === -1) {
    throw new Error("Completed task not found");
  }

  const [task] = completed.splice(index, 1);
  const reopenedTask: Task = {
    ...task,
    status: "pending"
  };
  delete reopenedTask.completedAt;

  pending.push(reopenedTask);
  await Promise.all([
    writePendingTasks(pending.sort(comparePending)),
    writeCompletedTasks(completed.sort(compareCompleted))
  ]);

  return normalizeTask(reopenedTask);
}
