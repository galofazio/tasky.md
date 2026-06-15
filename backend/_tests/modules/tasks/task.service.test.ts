import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "../../../src/modules/tasks/index.js";

vi.mock("../../../src/modules/tasks/task.repository.js", () => ({
  readCompletedTasks: vi.fn(),
  readPendingTasks: vi.fn(),
  writeCompletedTasks: vi.fn(),
  writePendingTasks: vi.fn()
}));

import {
  completeTask,
  createTask,
  getTasksForDate,
  propagateTaskTagRenames,
  reopenTask,
  updateTask
} from "../../../src/modules/tasks/task.service.js";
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

  it("filters pending and completed tasks by date", async () => {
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
  expect(completedCount).toBe(1);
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
