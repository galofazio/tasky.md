import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

let givenVaultPath = "";

import {
  readCompletedTasks,
  readPendingTasks,
  writeCompletedTasks,
  writePendingTasks
} from "../../../src/modules/tasks/task.repository.js";
import type { Task } from "../../../src/modules/tasks/index.js";

describe("task repository", () => {
  beforeEach(async () => {
    givenVaultPath = await givenTemporaryVaultPath();
  });

  afterEach(async () => {
    await whenRemovingTemporaryVault(givenVaultPath);
  });

  it("writes and reads pending tasks", async () => {
    const givenTasks = givenPendingTasks();

    await whenWritingPendingTasks(givenTasks);
    const whenTasksAreRead = await whenReadingPendingTasks();

    thenTasksMatchById(whenTasksAreRead, ["task_1"]);
  });

  it("writes and reads completed tasks", async () => {
    const givenTasks = givenCompletedTasks();

    await whenWritingCompletedTasks(givenTasks);
    const whenTasksAreRead = await whenReadingCompletedTasks();

    thenTasksMatchById(whenTasksAreRead, ["task_2"]);
  });

  it("creates task files inside configured vault", async () => {
    const givenTasks = givenPendingTasks();

    await whenWritingPendingTasks(givenTasks);
    const whenFileContentIsRead = await whenReadingVaultFile("tasks.md");

    thenFileContainsTaskTitle(whenFileContentIsRead, "Write tests");
  });
});

async function givenTemporaryVaultPath(): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), "tasky-task-repository-"));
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
      title: "Done",
      status: "completed",
      completedAt: "2026-03-09T10:00:00.000Z"
    }
  ];
}

async function whenWritingPendingTasks(tasks: Task[]): Promise<void> {
  await writePendingTasks(tasks, givenVaultPath);
}

async function whenReadingPendingTasks(): Promise<Task[]> {
  return readPendingTasks(givenVaultPath);
}

async function whenWritingCompletedTasks(tasks: Task[]): Promise<void> {
  await writeCompletedTasks(tasks, givenVaultPath);
}

async function whenReadingCompletedTasks(): Promise<Task[]> {
  return readCompletedTasks(givenVaultPath);
}

async function whenReadingVaultFile(fileName: string): Promise<string> {
  return readFile(path.join(givenVaultPath, fileName), "utf8");
}

async function whenRemovingTemporaryVault(vaultPath: string): Promise<void> {
  if (!vaultPath) {
    return;
  }
  await rm(vaultPath, { recursive: true, force: true });
}

function thenTasksMatchById(tasks: Task[], expectedTaskIds: string[]): void {
  expect(tasks.map((task) => task.id)).toEqual(expectedTaskIds);
}

function thenFileContainsTaskTitle(content: string, expectedTitle: string): void {
  expect(content).toContain(`title=${expectedTitle}`);
}
