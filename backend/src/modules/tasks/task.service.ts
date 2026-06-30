import type { TaskTagDefinition } from "./task-tag-definition.type.js";
import type { TaskInput } from "./task-input.type.js";
import type { Task } from "./task.type.js";
import type { TaskQuery } from "./task-query.type.js";
import type { TaskAuditEventInput } from "./task-audit.type.js";
import { NotFoundError } from "../../shared/http/httpError.js";
import { toLocalDateString } from "./dateUtil.js";
import { calculateNextOccurrenceDate, parseRecurrenceString } from "./recurrenceUtil.js";
import { taskInputSchema } from "./task.schema.js";
import { countTasksByEffectiveStatus, getEffectiveTaskStatus, queryTasks } from "./taskQuery.js";
import { appendTaskAuditEvents } from "./taskAudit.repository.js";
import {
  readCompletedTasks,
  readPendingTasks,
  writeCompletedTasks,
  writePendingTasks
} from "./task.repository.js";

function getPendingOrder(task: Task): number {
  if (Number.isInteger(task.order) && (task.order ?? 0) > 0) {
    return task.order as number;
  }

  return Number.MAX_SAFE_INTEGER;
}

function comparePendingByDateAndOrder(a: Task, b: Task): number {
  return a.date.localeCompare(b.date) || getPendingOrder(a) - getPendingOrder(b) || a.title.localeCompare(b.title);
}

function compareCompletedByTime(a: Task, b: Task): number {
  return (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.title.localeCompare(b.title);
}

function buildTagRenameMap(
  previousTags: TaskTagDefinition[],
  nextTags: TaskTagDefinition[]
): Map<string, string> {
  const renames = new Map<string, string>();
  const sharedLength = Math.min(previousTags.length, nextTags.length);

  for (let index = 0; index < sharedLength; index += 1) {
    const previousTitle = previousTags[index]?.title.trim();
    const nextTitle = nextTags[index]?.title.trim();
    if (previousTitle && nextTitle && previousTitle !== nextTitle) {
      renames.set(previousTitle, nextTitle);
    }
  }

  return renames;
}

function renameTaskTag(task: Task, tagRenames: Map<string, string>): Task {
  const renamedTag = task.tag ? tagRenames.get(task.tag.trim()) : undefined;
  return renamedTag ? { ...task, tag: renamedTag } : task;
}

function createTaskId(): string {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeTask(task: Task): Task {
  const normalized: Task = {
    id: task.id,
    date: task.date,
    title: task.title,
    status: task.status,
    priority: task.priority ?? "medium"
  };

  if (Number.isInteger(task.order) && (task.order ?? 0) > 0) {
    normalized.order = task.order;
  }

  for (const key of ["time", "description", "recurrence", "location", "tag", "notePath", "completedAt"] as const) {
    const value = task[key];
    if (value) {
      normalized[key] = value;
    }
  }

  return normalized;
}

function normalizeAndSortPendingTasks(tasks: Task[]): Task[] {
  return tasks.sort(comparePendingByDateAndOrder).map(normalizeTask);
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
    throw new NotFoundError("Pending task not found");
  }
}

function ensureCompletedTaskIndex(index: number): void {
  if (index === -1) {
    throw new NotFoundError("Completed task not found");
  }
}

function buildUpdatedPendingTask(currentTask: Task, id: string, input: TaskInput): Task {
  const nextPendingStatus =
    input.status === "inprogress" || (input.status === undefined && currentTask.status === "inprogress")
      ? "inprogress"
      : "pending";

  const updatedTask: Task = {
    ...currentTask,
    ...input,
    id,
    status: nextPendingStatus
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

function buildNextRecurringTask(task: Task): Task | null {
  if (!parseRecurrenceString(task.recurrence)) {
    return null;
  }

  const nextDate = calculateNextOccurrenceDate(task.date, task.recurrence);
  if (!nextDate) {
    return null;
  }

  const nextTask: Task = {
    ...task,
    id: createTaskId(),
    date: nextDate,
    status: "pending"
  };
  delete nextTask.completedAt;

  return nextTask;
}

function buildReopenedTask(task: Task): Task {
  const reopenedTask: Task = {
    ...task,
    status: "pending"
  };
  delete reopenedTask.completedAt;
  return reopenedTask;
}

function clampPendingOrder(desiredOrder: number, tasksOnDateCount: number): number {
  const maxOrder = tasksOnDateCount + 1;
  return Math.max(1, Math.min(desiredOrder, maxOrder));
}

function rebalancePendingOrdersForDate(tasks: Task[], date: string): void {
  const tasksOnDate = tasks
    .filter((task) => task.date === date)
    .sort((a, b) => getPendingOrder(a) - getPendingOrder(b) || a.title.localeCompare(b.title));

  tasksOnDate.forEach((task, index) => {
    task.order = index + 1;
  });
}

function shiftPendingOrdersFrom(tasks: Task[], date: string, fromOrder: number): void {
  tasks
    .filter((task) => task.date === date && getPendingOrder(task) >= fromOrder)
    .forEach((task) => {
      task.order = getPendingOrder(task) + 1;
    });
}

function insertPendingTaskAtOrder(tasks: Task[], task: Task, date: string, desiredOrder: number): void {
  rebalancePendingOrdersForDate(tasks, date);

  const tasksOnDateCount = tasks.filter((candidate) => candidate.date === date).length;
  const nextOrder = clampPendingOrder(desiredOrder, tasksOnDateCount);

  shiftPendingOrdersFrom(tasks, date, nextOrder);

  task.date = date;
  task.order = nextOrder;
  tasks.push(task);

  rebalancePendingOrdersForDate(tasks, date);
}

async function getPendingAndCompletedTasks(): Promise<{ pending: Task[]; completed: Task[] }> {
  const [pending, completed] = await Promise.all([readPendingTasks(), readCompletedTasks()]);
  return { pending, completed };
}

export async function getAllTasks(query: TaskQuery = {}, now = new Date()): Promise<{
  tasks: Task[];
  pending: Task[];
  completed: Task[];
  archived: Task[];
  counts: ReturnType<typeof countTasksByEffectiveStatus>;
}> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const tasks = queryTasks([...pending, ...completed].map(normalizeTask), query, now);
  return {
    tasks,
    pending: tasks.filter((task) => task.effectiveStatus === "pending" || task.effectiveStatus === "inprogress"),
    completed: tasks.filter((task) => task.effectiveStatus === "completed"),
    archived: tasks.filter((task) => task.effectiveStatus === "archived"),
    counts: countTasksByEffectiveStatus(tasks)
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
    completed: getCompletedTasksForDate(normalizedCompletedTasks, date).filter(
      (task) => getEffectiveTaskStatus(task) === "completed"
    )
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

  insertPendingTaskAtOrder(pendingTasks, task, task.date, 1);
  await writePendingTasks(pendingTasks.sort(comparePendingByDateAndOrder));
  const createdTask = normalizeTask(task);
  await appendTaskAuditEvents([
    {
      action: "created",
      taskId: createdTask.id,
      before: null,
      after: createdTask
    }
  ]);

  return createdTask;
}

export async function updateTask(id: string, input: TaskInput): Promise<Task> {
  const validInput = taskInputSchema.parse(input);
  const pendingTasks = await readPendingTasks();
  const taskIndex = pendingTasks.findIndex((task) => task.id === id);

  ensurePendingTaskIndex(taskIndex);

  const currentTask = pendingTasks[taskIndex];
  pendingTasks.splice(taskIndex, 1);

  const updatedTask = buildUpdatedPendingTask(currentTask, id, validInput);
  const nextOrder = validInput.order ?? currentTask.order ?? 1;

  insertPendingTaskAtOrder(pendingTasks, updatedTask, updatedTask.date, nextOrder);

  if (currentTask.date !== updatedTask.date) {
    rebalancePendingOrdersForDate(pendingTasks, currentTask.date);
  }

  await writePendingTasks(pendingTasks.sort(comparePendingByDateAndOrder));
  const normalizedCurrentTask = normalizeTask(currentTask);
  const normalizedUpdatedTask = normalizeTask(updatedTask);
  await appendTaskAuditEvents([
    {
      action: "updated",
      taskId: id,
      before: normalizedCurrentTask,
      after: normalizedUpdatedTask
    }
  ]);

  return normalizedUpdatedTask;
}

export async function updateCompletedTask(id: string, input: TaskInput): Promise<Task> {
  const validInput = taskInputSchema.parse(input);
  const completedTasks = await readCompletedTasks();
  const taskIndex = completedTasks.findIndex((task) => task.id === id);
  ensureCompletedTaskIndex(taskIndex);

  const currentTask = completedTasks[taskIndex];
  const updatedTask: Task = {
    ...currentTask,
    ...validInput,
    id,
    status: "completed",
    completedAt: currentTask.completedAt,
    priority: validInput.priority ?? currentTask.priority ?? "medium"
  };
  completedTasks[taskIndex] = updatedTask;
  await writeCompletedTasks(completedTasks.sort(compareCompletedByTime));

  const normalizedCurrentTask = normalizeTask(currentTask);
  const normalizedUpdatedTask = normalizeTask(updatedTask);
  await appendTaskAuditEvents([{ action: "updated", taskId: id, before: normalizedCurrentTask, after: normalizedUpdatedTask }]);
  return normalizedUpdatedTask;
}

export async function deleteTask(id: string): Promise<void> {
  const pendingTasks = await readPendingTasks();
  const taskToDelete = pendingTasks.find((task) => task.id === id);
  const nextPendingTasks = pendingTasks.filter((task) => task.id !== id);

  if (!taskToDelete) {
    throw new NotFoundError("Pending task not found");
  }

  rebalancePendingOrdersForDate(nextPendingTasks, taskToDelete.date);
  await writePendingTasks(nextPendingTasks.sort(comparePendingByDateAndOrder));
  await appendTaskAuditEvents([
    {
      action: "deleted",
      taskId: taskToDelete.id,
      before: normalizeTask(taskToDelete),
      after: null
    }
  ]);
}

export async function completeTask(id: string): Promise<Task> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const pendingTaskIndex = pending.findIndex((task) => task.id === id);

  ensurePendingTaskIndex(pendingTaskIndex);

  const [taskToComplete] = pending.splice(pendingTaskIndex, 1);
  const completedTask = buildCompletedTask(taskToComplete);
  const nextRecurringTask = buildNextRecurringTask(taskToComplete);

  completed.push(completedTask);
  rebalancePendingOrdersForDate(pending, taskToComplete.date);
  if (nextRecurringTask) {
    insertPendingTaskAtOrder(pending, nextRecurringTask, nextRecurringTask.date, 1);
  }

  await Promise.all([
    writePendingTasks(pending.sort(comparePendingByDateAndOrder)),
    writeCompletedTasks(completed.sort(compareCompletedByTime))
  ]);
  const normalizedCompletedTask = normalizeTask(completedTask);
  const auditEvents: TaskAuditEventInput[] = [
    {
      action: "completed",
      taskId: completedTask.id,
      before: normalizeTask(taskToComplete),
      after: normalizedCompletedTask,
      details: nextRecurringTask ? { nextRecurringTaskId: nextRecurringTask.id } : undefined
    }
  ];
  if (nextRecurringTask) {
    auditEvents.push({
      action: "created",
      taskId: nextRecurringTask.id,
      before: null,
      after: normalizeTask(nextRecurringTask),
      details: { recurringFromTaskId: taskToComplete.id }
    });
  }
  await appendTaskAuditEvents(auditEvents);

  return normalizedCompletedTask;
}

export async function reopenTask(id: string): Promise<Task> {
  const { pending, completed } = await getPendingAndCompletedTasks();
  const completedTaskIndex = completed.findIndex((task) => task.id === id);

  ensureCompletedTaskIndex(completedTaskIndex);

  const [taskToReopen] = completed.splice(completedTaskIndex, 1);
  const reopenedTask = buildReopenedTask(taskToReopen);

  insertPendingTaskAtOrder(pending, reopenedTask, reopenedTask.date, 1);

  await Promise.all([
    writePendingTasks(pending.sort(comparePendingByDateAndOrder)),
    writeCompletedTasks(completed.sort(compareCompletedByTime))
  ]);
  const normalizedReopenedTask = normalizeTask(reopenedTask);
  await appendTaskAuditEvents([
    {
      action: "reopened",
      taskId: reopenedTask.id,
      before: normalizeTask(taskToReopen),
      after: normalizedReopenedTask
    }
  ]);

  return normalizedReopenedTask;
}

export async function propagateTaskTagRenames(
  vaultPath: string,
  previousTags: TaskTagDefinition[],
  nextTags: TaskTagDefinition[]
): Promise<void> {
  const tagRenames = buildTagRenameMap(previousTags, nextTags);
  if (!tagRenames.size) {
    return;
  }

  const [pending, completed] = await Promise.all([
    readPendingTasks(vaultPath),
    readCompletedTasks(vaultPath)
  ]);

  const renamedPending = pending.map((task) => renameTaskTag(task, tagRenames));
  const renamedCompleted = completed.map((task) => renameTaskTag(task, tagRenames));

  await Promise.all([
    writePendingTasks(renamedPending.sort(comparePendingByDateAndOrder), vaultPath),
    writeCompletedTasks(renamedCompleted.sort(compareCompletedByTime), vaultPath)
  ]);

  const auditEvents = [...pending, ...completed].flatMap((task) => {
    const renamedTask = renameTaskTag(task, tagRenames);
    if (renamedTask === task) {
      return [];
    }
    return [
      {
        action: "updated" as const,
        taskId: task.id,
        before: normalizeTask(task),
        after: normalizeTask(renamedTask),
        details: { reason: "tag_renamed" }
      }
    ];
  });
  await appendTaskAuditEvents(auditEvents, vaultPath);
}
