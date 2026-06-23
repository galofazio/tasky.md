import { describe, expectTypeOf, it } from "vitest";
import type { TaskInput } from "../../../src/modules/tasks/task-input.type.js";

describe("task-input type", () => {
  it("contains required task input fields", () => {
    const givenInput = givenTaskInput();

    const whenInputIsAssigned = whenAssigningTaskInput(givenInput);

    thenTaskInputMatchesType(whenInputIsAssigned);
  });
});

function givenTaskInput(): TaskInput {
  return { date: "2026-03-09", title: "Write tests" };
}

function whenAssigningTaskInput(input: TaskInput): TaskInput {
  return input;
}

function thenTaskInputMatchesType(input: TaskInput): void {
  expectTypeOf(input).toMatchTypeOf<TaskInput>();
}
