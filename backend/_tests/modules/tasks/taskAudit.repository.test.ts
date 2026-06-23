import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { appendTaskAuditEvents } from "../../../src/modules/tasks/taskAudit.repository.js";

let vaultPath = "";

afterEach(async () => {
  if (vaultPath) {
    await rm(vaultPath, { recursive: true, force: true });
  }
});

describe("task audit repository", () => {
  it("appends JSON Lines events without changing task storage", async () => {
    vaultPath = await mkdtemp(path.join(os.tmpdir(), "tasky-audit-"));

    await appendTaskAuditEvents(
      [{ action: "deleted", taskId: "task_1", before: null, after: null }],
      vaultPath
    );
    await appendTaskAuditEvents(
      [{ action: "reopened", taskId: "task_2", before: null, after: null }],
      vaultPath
    );

    const lines = (await readFile(path.join(vaultPath, "audit.jsonl"), "utf8")).trim().split("\n");
    expect(lines.map((line) => JSON.parse(line))).toEqual([
      expect.objectContaining({ action: "deleted", taskId: "task_1", timestamp: expect.any(String) }),
      expect.objectContaining({ action: "reopened", taskId: "task_2", timestamp: expect.any(String) })
    ]);
  });
});
