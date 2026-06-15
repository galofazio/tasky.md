import { describe, expectTypeOf, it } from "vitest";
import type { Task } from "../../../src/modules/tasks/task.type.js";

describe("task type", () => {
  it("contains required task fields", () => {
    const givenTask = givenTaskValue();

    const whenTaskIsAssigned = whenAssigningTask(givenTask);

    thenTaskMatchesType(whenTaskIsAssigned);
  });
});

function givenTaskValue(): Task {
  return {
    id: "task_1",
    date: "2026-03-09",
    title: "Write tests",
    status: "pending"
  };
}

function whenAssigningTask(task: Task): Task {
  return task;
}

function thenTaskMatchesType(task: Task): void {
  expectTypeOf(task).toMatchTypeOf<Task>();
}
