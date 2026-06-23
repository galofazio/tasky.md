import { describe, expectTypeOf, it } from "vitest";
import type { TaskStatus } from "../../../src/modules/tasks/task-status.type.js";

describe("task-status type", () => {
  it("describes pending/completed statuses", () => {
    const givenStatus = givenTaskStatus();

    const whenStatusIsAssigned = whenAssigningTaskStatus(givenStatus);

    thenTaskStatusMatchesType(whenStatusIsAssigned);
  });
});

function givenTaskStatus(): TaskStatus {
  return "pending";
}

function whenAssigningTaskStatus(status: TaskStatus): TaskStatus {
  return status;
}

function thenTaskStatusMatchesType(status: TaskStatus): void {
  expectTypeOf(status).toMatchTypeOf<TaskStatus>();
}
