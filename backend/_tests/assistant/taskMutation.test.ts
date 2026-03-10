import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { executeTaskMutation } from "../../src/assistant/taskMutation.js";
import { parseTaskLine } from "../../src/utils/taskParser.js";

async function runMutation(payload: Record<string, unknown>): Promise<unknown> {
  return executeTaskMutation(JSON.stringify(payload));
}

async function readTaskLines(filePath: string): Promise<string[]> {
  const content = await readFile(filePath, "utf8");
  return content.split(/\r?\n/).filter((line) => line.trim().length > 0);
}

function parseTasks(lines: string[]) {
  return lines.map((line) => parseTaskLine(line)).filter((task) => Boolean(task));
}

describe("assistant task mutation pipeline", () => {
  afterEach(() => {
    delete process.env.VAULT_ROOT;
  });

  it("create_task adds one task and keeps unrelated tasks", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Task A | tag=Work | id=task_a",
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=Task B | tag=Home | id=task_b",
        ""
      ].join("\n"),
      "utf8"
    );

    await runMutation({
      action: "create_task",
      task: {
        date: "2026-03-12",
        title: "Read all the news in the world"
      }
    });

    const lines = await readTaskLines(tasksPath);
    const tasks = parseTasks(lines);
    expect(tasks).toHaveLength(3);
    expect(tasks.some((task) => task?.id === "task_a")).toBe(true);
    expect(tasks.some((task) => task?.id === "task_b")).toBe(true);
    expect(tasks.some((task) => task?.title === "Read all the news in the world")).toBe(true);
  });

  it("update_task changes exactly one task", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Task A | tag=Work | id=task_a",
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=Task B | tag=Home | id=task_b",
        ""
      ].join("\n"),
      "utf8"
    );

    await runMutation({
      action: "update_task",
      selector: { id: "task_b" },
      patch: { title: "Task B updated", time: "09:00" }
    });

    const tasks = parseTasks(await readTaskLines(tasksPath));
    expect(tasks).toHaveLength(2);
    expect(tasks.find((task) => task?.id === "task_a")?.title).toBe("Task A");
    expect(tasks.find((task) => task?.id === "task_b")).toMatchObject({ title: "Task B updated", time: "09:00" });
  });

  it("supports create_task and update_task across all editable task fields", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(tasksPath, "", "utf8");

    await runMutation({
      action: "create_task",
      task: {
        id: "task_custom",
        date: "2026-03-12",
        title: "All fields task",
        status: "inprogress",
        order: 2,
        time: "08:30",
        description: "Initial description",
        recurrence: "weekly",
        location: "Desk",
        tag: "Work",
        notePath: "Areas/Work/Note.md"
      }
    });

    await runMutation({
      action: "update_task",
      selector: { id: "task_custom" },
      patch: {
        title: "All fields task updated",
        status: "completed",
        order: 3,
        time: "09:00",
        description: "Updated description",
        recurrence: "monthly",
        location: "Office",
        tag: "Important",
        notePath: "Areas/Work/Updated.md",
        completedAt: "2026-03-12T09:00:00.000Z"
      }
    });

    const updatedTask = parseTasks(await readTaskLines(tasksPath)).find((task) => task?.id === "task_custom");
    expect(updatedTask).toMatchObject({
      id: "task_custom",
      date: "2026-03-12",
      title: "All fields task updated",
      status: "completed",
      order: 3,
      time: "09:00",
      description: "Updated description",
      recurrence: "monthly",
      location: "Office",
      tag: "Important",
      notePath: "Areas/Work/Updated.md",
      completedAt: "2026-03-12T09:00:00.000Z"
    });
  });

  it("supports field deletion via null/empty values in update patch", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      "- [ ] date=2026-03-11 | status=pending | order=1 | title=Task B | time=09:00 | description=desc | recurrence=weekly | location=Home | tag=Work | notePath=Areas/Work/Note.md | id=task_b\n",
      "utf8"
    );

    await runMutation({
      action: "update_task",
      selector: { id: "task_b" },
      patch: {
        time: null,
        description: "",
        recurrence: null,
        location: "",
        tag: null,
        notePath: ""
      }
    });

    const updatedTask = parseTasks(await readTaskLines(tasksPath)).find((task) => task?.id === "task_b");
    expect(updatedTask).toMatchObject({
      id: "task_b",
      title: "Task B",
      date: "2026-03-11"
    });
    expect(updatedTask?.time).toBeUndefined();
    expect(updatedTask?.description).toBeUndefined();
    expect(updatedTask?.recurrence).toBeUndefined();
    expect(updatedTask?.location).toBeUndefined();
    expect(updatedTask?.tag).toBeUndefined();
    expect(updatedTask?.notePath).toBeUndefined();
  });

  it("delete_task removes only intended task", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Task A | tag=Work | id=task_a",
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=Task B | tag=Home | id=task_b",
        ""
      ].join("\n"),
      "utf8"
    );

    await runMutation({
      action: "delete_task",
      selector: { id: "task_a" }
    });

    const tasks = parseTasks(await readTaskLines(tasksPath));
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.id).toBe("task_b");
  });

  it("complete_task changes only targeted task status/checkbox", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Task A | tag=Work | id=task_a",
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=Task B | tag=Home | id=task_b",
        ""
      ].join("\n"),
      "utf8"
    );

    await runMutation({
      action: "complete_task",
      selector: { id: "task_b" }
    });

    const lines = await readTaskLines(tasksPath);
    const completedLine = lines.find((line) => line.includes("id=task_b"));
    const untouchedLine = lines.find((line) => line.includes("id=task_a"));
    expect(completedLine?.startsWith("- [x] ")).toBe(true);
    expect(untouchedLine?.startsWith("- [ ] ")).toBe(true);
  });

  it("rejects ambiguous selector to prevent accidental unrelated task loss", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Repeat title | tag=Work | id=task_a",
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=Repeat title | tag=Home | id=task_b",
        ""
      ].join("\n"),
      "utf8"
    );

    await expect(
      runMutation({
        action: "delete_task",
        selector: { title: "Repeat title" }
      })
    ).rejects.toThrow(/multiple tasks/i);

    const tasks = parseTasks(await readTaskLines(tasksPath));
    expect(tasks).toHaveLength(2);
  });

  it("regression: creating one task cannot wipe unrelated existing tasks", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-mutate-"));
    process.env.VAULT_ROOT = vaultRoot;
    const tasksPath = path.join(vaultRoot, "tasks.md");
    await writeFile(
      tasksPath,
      [
        "- [ ] date=2026-03-09 | status=pending | order=1 | title=Pay rent | time=10:00 | description=Transfer via bank app | recurrence=monthly | location=Home | tag=Finance | notePath=Areas/Finance/Rent.md | id=task_001",
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Plan sprint | time=09:00 | tag=Work | id=task_002",
        "- [ ] date=2026-03-11 | status=pending | order=4 | title=Go to the market | time=00:00 | location=Supermarket | tag=Errands | id=task_003",
        ""
      ].join("\n"),
      "utf8"
    );

    await runMutation({
      action: "create_task",
      task: {
        date: "2026-03-12",
        title: "Read all the news in the world"
      }
    });

    const tasks = parseTasks(await readTaskLines(tasksPath));
    expect(tasks).toHaveLength(4);
    expect(tasks.some((task) => task?.id === "task_001")).toBe(true);
    expect(tasks.some((task) => task?.id === "task_002")).toBe(true);
    expect(tasks.some((task) => task?.id === "task_003")).toBe(true);
    expect(tasks.some((task) => task?.title === "Read all the news in the world")).toBe(true);
  });
});
