import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { executeAssistantToolCall } from "../../../src/modules/assistant/tools.js";

async function callTool(name: string, input: Record<string, unknown>): Promise<unknown> {
  return executeAssistantToolCall(name, JSON.stringify(input));
}

describe("assistant tools safe write behavior", () => {
  afterEach(() => {
    delete process.env.VAULT_ROOT;
  });

  it("returns fileHash from read_file", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    const result = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash?: string };

    expect(typeof result.fileHash).toBe("string");
    expect(result.fileHash?.length).toBeGreaterThan(10);
  });

  it("rejects writing existing file without expectedHash", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    await expect(
      callTool("write_file", {
        relativePath: "notes.md",
        content: "line B\n"
      })
    ).rejects.toThrow(/missing 'expectedHash'/i);
  });

  it("allows safe write when expectedHash matches", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\nline B\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash: string };
    const writeResult = (await callTool("write_file", {
      relativePath: "notes.md",
      content: ["line A", "line C", ""].join("\n"),
      expectedHash: readResult.fileHash
    })) as { backupPath?: string };

    const content = await readFile(path.join(vaultRoot, "notes.md"), "utf8");
    expect(content).toContain("line C");
    expect(writeResult.backupPath).toBe("notes.md.bak");
  });

  it("rejects destructive overwrite unless force=true", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(
      path.join(vaultRoot, "notes.md"),
      ["line A", "line B", "line C", "line D", ""].join("\n"),
      "utf8"
    );

    const readResult = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash: string };

    await expect(
      callTool("write_file", {
        relativePath: "notes.md",
        content: "line X\n",
        expectedHash: readResult.fileHash
      })
    ).rejects.toThrow(/removes too much existing content/i);

    await expect(
      callTool("write_file", {
        relativePath: "notes.md",
        content: "line X\n",
        expectedHash: readResult.fileHash,
        force: true
      })
    ).resolves.toBeTruthy();
  });

  it("allows hash-checked task file edits and creates a backup", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "tasks.md"), "- [ ] date=2026-03-10 | title=A | id=1\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "tasks.md" })) as { fileHash: string };

    const result = (await callTool("write_file", {
      relativePath: "tasks.md",
      content: "- [ ] date=2026-03-10 | title=B | id=1\n",
      expectedHash: readResult.fileHash
    })) as { backupPath: string };

    expect(result.backupPath).toBe("tasks.md.bak");
    expect(await readFile(path.join(vaultRoot, "tasks.md"), "utf8")).toContain("title=B");
  });
});
