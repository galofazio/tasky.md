import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "../../../src/modules/tasks/index.js";

vi.mock("../../../src/modules/tasks/task.repository.js", () => ({
  readCompletedTasks: vi.fn(),
  readPendingTasks: vi.fn(),
  writeCompletedTasks: vi.fn(),
  writePendingTasks: vi.fn()
}));
vi.mock("../../../src/modules/tasks/taskAudit.repository.js", () => ({
  appendTaskAuditEvents: vi.fn()
}));

import {
  completeTask,
  createTask,
  deleteTask,
  getTasksForDate,
  propagateTaskTagRenames,
  reopenTask,
  updateCompletedTask,
  updateTask
} from "../../../src/modules/tasks/task.service.js";
import { appendTaskAuditEvents } from "../../../src/modules/tasks/taskAudit.repository.js";
import {
  readCompletedTasks,
  readPendingTasks,
  writeCompletedTasks,
  writePendingTasks
} from "../../../src/modules/tasks/task.repository.js";

describe("task service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a pending task and persists sorted tasks", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue([]);
    const givenInput = givenTaskInput();

    const whenTaskIsCreated = await whenCreatingTask(givenInput);

    thenCreatedTaskIsPending(whenTaskIsCreated.status);
    thenPendingTasksWereWritten(writePendingTasks);
  });

  it("filters pending tasks and hides archived completions by date", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue(givenPendingTasks());
    vi.mocked(readCompletedTasks).mockResolvedValue(givenCompletedTasks());

    const whenTasksAreRequested = await whenGettingTasksForDate("2026-03-09");

    thenDateSliceContainsExpectedCounts(whenTasksAreRequested.pending.length, whenTasksAreRequested.completed.length);
  });

  it("completes and reopens a task", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue(givenPendingTasks());
    vi.mocked(readCompletedTasks).mockResolvedValue([]);

    const whenTaskIsCompleted = await whenCompletingTask("task_1");

    thenTaskIsCompleted(whenTaskIsCompleted.status);

    vi.mocked(readPendingTasks).mockResolvedValue([]);
    vi.mocked(readCompletedTasks).mockResolvedValue([whenTaskIsCompleted]);

    const whenTaskIsReopened = await whenReopeningTask("task_1");

    thenTaskIsPending(whenTaskIsReopened.status);
    thenCompletedTasksWereWritten(writeCompletedTasks);
  });

  it("updates an existing pending task", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue(givenPendingTasks());
    const givenInput = givenUpdatedTaskInput();

    const whenTaskIsUpdated = await whenUpdatingTask("task_1", givenInput);

    thenUpdatedTaskHasExpectedTitle(whenTaskIsUpdated.title, "Updated title");
  });

  it("updates completed task priority without changing completedAt", async () => {
    const completedTask = givenCompletedTasks()[0];
    vi.mocked(readCompletedTasks).mockResolvedValue([completedTask]);

    const updated = await updateCompletedTask(completedTask.id, {
      date: completedTask.date,
      title: completedTask.title,
      priority: "high"
    });

    expect(updated).toMatchObject({ priority: "high", completedAt: completedTask.completedAt, status: "completed" });
    expect(writeCompletedTasks).toHaveBeenCalled();
  });

  it("completes recurring task and creates next occurrence from scheduled date", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue(givenRecurringPendingTasks());
    vi.mocked(readCompletedTasks).mockResolvedValue([]);

    const whenTaskIsCompleted = await whenCompletingTask("task_recurring");

    thenTaskIsCompleted(whenTaskIsCompleted.status);
    thenPendingWriteContainsNextRecurringDate(writePendingTasks, "2026-04-09");
    thenPendingWriteContainsRecurringTaskWithNewId(writePendingTasks, "task_recurring");
  });

  it("propagates tag renames through the tasks public operation", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue([{ ...givenPendingTasks()[0], tag: "work" }]);
    vi.mocked(readCompletedTasks).mockResolvedValue([{ ...givenCompletedTasks()[0], tag: "work" }]);

    await propagateTaskTagRenames(
      "C:/vault",
      [{ title: "work" }],
      [{ title: "projects" }]
    );

    expect(writePendingTasks).toHaveBeenCalledWith(
      [expect.objectContaining({ tag: "projects" })],
      "C:/vault"
    );
    expect(writeCompletedTasks).toHaveBeenCalledWith(
      [expect.objectContaining({ tag: "projects" })],
      "C:/vault"
    );
  });

  it("deletes a task, rebalances the remaining order, and records the deletion", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue([
      { ...givenPendingTasks()[0], order: 1 },
      { id: "task_3", date: "2026-03-09", title: "Second", status: "pending", order: 2 }
    ]);

    await deleteTask("task_1");

    expect(writePendingTasks).toHaveBeenCalledWith([
      expect.objectContaining({ id: "task_3", order: 1 })
    ]);
    expect(appendTaskAuditEvents).toHaveBeenCalledWith([
      expect.objectContaining({ action: "deleted", taskId: "task_1", after: null })
    ]);
  });

  it("rejects operations for tasks that do not exist", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue([]);

    await expect(deleteTask("missing")).rejects.toMatchObject({ statusCode: 404 });
    await expect(updateTask("missing", givenUpdatedTaskInput())).rejects.toMatchObject({ statusCode: 404 });
  });

  it("clamps an updated task order to the end of its date", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue([
      { ...givenPendingTasks()[0], order: 1 },
      { id: "task_3", date: "2026-03-09", title: "Second", status: "pending", order: 2 }
    ]);

    const updated = await updateTask("task_1", { ...givenUpdatedTaskInput(), order: 999 });

    expect(updated.order).toBe(2);
  });

  it("records completed and reopened transitions", async () => {
    vi.mocked(readPendingTasks).mockResolvedValue(givenPendingTasks());
    vi.mocked(readCompletedTasks).mockResolvedValue([]);
    const completed = await completeTask("task_1");

    vi.mocked(readPendingTasks).mockResolvedValue([]);
    vi.mocked(readCompletedTasks).mockResolvedValue([completed]);
    await reopenTask("task_1");

    expect(appendTaskAuditEvents).toHaveBeenNthCalledWith(
      1,
      [expect.objectContaining({ action: "completed", taskId: "task_1" })]
    );
    expect(appendTaskAuditEvents).toHaveBeenNthCalledWith(
      2,
      [expect.objectContaining({ action: "reopened", taskId: "task_1" })]
    );
  });
});

function givenTaskInput() {
  return {
    date: "2026-03-09",
    title: "Write tests"
  };
}

function givenUpdatedTaskInput() {
  return {
    date: "2026-03-09",
    title: "Updated title"
  };
}

function givenPendingTasks(): Task[] {
  return [
    {
      id: "task_1",
      date: "2026-03-09",
      title: "Write tests",
      status: "pending"
    }
  ];
}

function givenCompletedTasks(): Task[] {
  return [
    {
      id: "task_2",
      date: "2026-03-09",
      title: "Already done",
      status: "completed",
      completedAt: "2026-03-09T10:00:00.000Z"
    }
  ];
}

function givenRecurringPendingTasks(): Task[] {
  return [
    {
      id: "task_recurring",
      date: "2026-03-09",
      title: "Pay rent",
      status: "pending",
      recurrence: "monthly(1)",
      order: 1
    }
  ];
}

async function whenCreatingTask(input: ReturnType<typeof givenTaskInput>) {
  return createTask(input);
}

async function whenGettingTasksForDate(date: string) {
  return getTasksForDate(date);
}

async function whenCompletingTask(taskId: string) {
  return completeTask(taskId);
}

async function whenReopeningTask(taskId: string) {
  return reopenTask(taskId);
}

async function whenUpdatingTask(taskId: string, input: ReturnType<typeof givenUpdatedTaskInput>) {
  return updateTask(taskId, input);
}

function thenCreatedTaskIsPending(status: string): void {
  expect(status).toBe("pending");
}

function thenPendingTasksWereWritten(writeSpy: typeof writePendingTasks): void {
  expect(writeSpy).toHaveBeenCalledTimes(1);
}

function thenDateSliceContainsExpectedCounts(pendingCount: number, completedCount: number): void {
  expect(pendingCount).toBe(1);
  expect(completedCount).toBe(0);
}

function thenTaskIsCompleted(status: string): void {
  expect(status).toBe("completed");
}

function thenTaskIsPending(status: string): void {
  expect(status).toBe("pending");
}

function thenCompletedTasksWereWritten(writeSpy: typeof writeCompletedTasks): void {
  expect(writeSpy).toHaveBeenCalled();
}

function thenUpdatedTaskHasExpectedTitle(actualTitle: string, expectedTitle: string): void {
  expect(actualTitle).toBe(expectedTitle);
}

function thenPendingWriteContainsNextRecurringDate(writeSpy: typeof writePendingTasks, expectedDate: string): void {
  const pendingTasks = getLastWrittenPendingTasks(writeSpy);
  expect(pendingTasks.some((task) => task.date === expectedDate && task.status === "pending")).toBe(true);
}

function thenPendingWriteContainsRecurringTaskWithNewId(writeSpy: typeof writePendingTasks, previousId: string): void {
  const pendingTasks = getLastWrittenPendingTasks(writeSpy);
  const recurringTask = pendingTasks.find((task) => task.recurrence === "monthly(1)");
  expect(recurringTask).toBeDefined();
  expect(recurringTask?.id).not.toBe(previousId);
}

function getLastWrittenPendingTasks(writeSpy: typeof writePendingTasks): Task[] {
  const lastCall = vi.mocked(writeSpy).mock.calls.at(-1);
  if (!lastCall) {
    throw new Error("writePendingTasks was not called");
  }

  return lastCall[0] as Task[];
}
