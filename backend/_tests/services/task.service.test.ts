import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "../../src/types/index.js";

vi.mock("../../src/services/file.service.js", () => ({
  readCompletedTasks: vi.fn(),
  readPendingTasks: vi.fn(),
  writeCompletedTasks: vi.fn(),
  writePendingTasks: vi.fn()
}));

import {
  completeTask,
  createTask,
  getTasksForDate,
  reopenTask,
  updateTask
} from "../../src/services/task.service.js";
import {
  readCompletedTasks,
  readPendingTasks,
  writeCompletedTasks,
  writePendingTasks
} from "../../src/services/file.service.js";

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
