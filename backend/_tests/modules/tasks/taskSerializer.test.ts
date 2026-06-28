import { describe, expect, it } from "vitest";
import type { Task } from "../../../src/modules/tasks/index.js";
import { serializeTask } from "../../../src/modules/tasks/taskSerializer.js";

describe("taskSerializer", () => {
  it("serializes completed tasks with completedAt", () => {
    const givenTask = givenCompletedTask();

    const whenTaskIsSerialized = whenSerializingTask(givenTask);

    thenSerializedTaskContainsCompletedAt(whenTaskIsSerialized);
    expect(whenTaskIsSerialized).toContain("priority=medium");
  });
});

function givenCompletedTask(): Task {
  return {
    id: "task_1",
    date: "2026-03-09",
    title: "Done",
    status: "completed",
    completedAt: "2026-03-09T10:00:00.000Z"
  };
}

function whenSerializingTask(task: Task): string {
  return serializeTask(task);
}

function thenSerializedTaskContainsCompletedAt(serializedTask: string): void {
  expect(serializedTask).toContain("completedAt=2026-03-09T10:00:00.000Z");
}
