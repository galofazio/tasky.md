import { describe, expect, it } from "vitest";
import type { Task } from "../../../src/modules/tasks/index.js";
import { getEffectiveTaskStatus, queryTasks } from "../../../src/modules/tasks/taskQuery.js";

const now = new Date("2026-06-27T15:00:00.000Z");
const tasks: Task[] = [
  { id: "1", date: "2026-06-27", title: "Árbol review", status: "pending", priority: "high", tag: "Work" },
  { id: "2", date: "2026-06-28", title: "Buy milk", status: "inprogress", priority: "low", tag: "Home" },
  { id: "3", date: "2026-06-26", title: "Done today", status: "completed", completedAt: "2026-06-27T12:00:00.000Z" },
  { id: "4", date: "2026-06-25", title: "Old done", status: "completed", completedAt: "2026-06-26T12:00:00.000Z" }
];

describe("taskQuery", () => {
  it("derives archived without changing completed status", () => {
    expect(getEffectiveTaskStatus(tasks[3], now)).toBe("archived");
    expect(tasks[3].status).toBe("completed");
  });

  it("treats completed tasks without a timestamp as archived", () => {
    expect(getEffectiveTaskStatus({ id: "5", date: "2026-06-27", title: "Legacy", status: "completed" }, now)).toBe("archived");
  });

  it("combines accent-insensitive text, status, priority, tag, and date filters", () => {
    const result = queryTasks(tasks, {
      q: "arbol",
      statuses: ["pending", "inprogress"],
      priorities: ["high"],
      tags: ["work"],
      year: 2026,
      month: 6
    }, now);
    expect(result.map((task) => task.id)).toEqual(["1"]);
  });

  it("filters archived and sorts priorities high to low by default", () => {
    expect(queryTasks(tasks, { statuses: ["archived"] }, now).map((task) => task.id)).toEqual(["4"]);
    expect(queryTasks(tasks, { sort: "priority" }, now).map((task) => task.priority)).toEqual(["high", "medium", "medium", "low"]);
  });

  it("sorts tagged tasks before untagged tasks", () => {
    expect(queryTasks(tasks, { sort: "tag" }, now).map((task) => task.id)).toEqual(["2", "1", "4", "3"]);
  });
});
