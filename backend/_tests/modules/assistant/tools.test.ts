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

  it("accepts JSON tool arguments wrapped in a code fence", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    const result = (await executeAssistantToolCall(
      "read_file",
      "```json\n{\"relativePath\":\"notes.md\"}\n```"
    )) as { content?: string };

    expect(result.content).toBe("line A\n");
  });

  it("accepts JSON tool arguments with surrounding text", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    const result = (await executeAssistantToolCall(
      "read_file",
      "arguments: {\"relativePath\":\"notes.md\"}"
    )) as { content?: string };

    expect(result.content).toBe("line A\n");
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

  it("allows hash-checked append and creates a backup", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash: string };
    const appendResult = (await callTool("append_to_file", {
      relativePath: "notes.md",
      content: "line B",
      expectedHash: readResult.fileHash
    })) as { backupPath?: string; appendedBytes?: number };

    expect(appendResult.backupPath).toBe("notes.md.bak");
    expect(appendResult.appendedBytes).toBeGreaterThan(0);
    expect(await readFile(path.join(vaultRoot, "notes.md"), "utf8")).toBe("line A\nline B\n");
  });

  it("rejects appending existing file without expectedHash", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\n", "utf8");

    await expect(
      callTool("append_to_file", {
        relativePath: "notes.md",
        content: "line B"
      })
    ).rejects.toThrow(/missing 'expectedHash'/i);
  });

  it("allows hash-checked exact replacement and creates a backup", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\nline B\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash: string };
    const replaceResult = (await callTool("replace_in_file", {
      relativePath: "notes.md",
      search: "line B",
      replacement: "line C",
      expectedHash: readResult.fileHash,
      replaceAll: false
    })) as { backupPath?: string; replacements?: number };

    expect(replaceResult.backupPath).toBe("notes.md.bak");
    expect(replaceResult.replacements).toBe(1);
    expect(await readFile(path.join(vaultRoot, "notes.md"), "utf8")).toBe("line A\nline C\n");
  });

  it("rejects ambiguous exact replacement unless replaceAll=true", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "notes.md"), "line A\nline A\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "notes.md" })) as { fileHash: string };

    await expect(
      callTool("replace_in_file", {
        relativePath: "notes.md",
        search: "line A",
        replacement: "line B",
        expectedHash: readResult.fileHash,
        replaceAll: false
      })
    ).rejects.toThrow(/appears multiple times/i);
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

  it("allows appending one task line without rewriting the task file", async () => {
    const vaultRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-tools-"));
    process.env.VAULT_ROOT = vaultRoot;
    await writeFile(path.join(vaultRoot, "tasks.md"), "- [ ] date=2026-03-10 | status=pending | order=1 | title=A | id=1\n", "utf8");

    const readResult = (await callTool("read_file", { relativePath: "tasks.md" })) as { fileHash: string };
    const taskLine = "- [ ] date=2026-03-11 | status=pending | order=1 | title=B | id=2";
    const result = (await callTool("append_to_file", {
      relativePath: "tasks.md",
      content: taskLine,
      expectedHash: readResult.fileHash
    })) as { backupPath: string };

    expect(result.backupPath).toBe("tasks.md.bak");
    expect(await readFile(path.join(vaultRoot, "tasks.md"), "utf8")).toBe(
      "- [ ] date=2026-03-10 | status=pending | order=1 | title=A | id=1\n" +
        "- [ ] date=2026-03-11 | status=pending | order=1 | title=B | id=2\n"
    );
  });
});
