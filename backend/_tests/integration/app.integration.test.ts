import request from "supertest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Express } from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";

describe("backend application", () => {
  let app: Express;
  let temporaryRoot = "";
  let vaultPath = "";

  beforeAll(async () => {
    temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "tasky-integration-"));
    vaultPath = path.join(temporaryRoot, "vault");
    const settingsFile = path.join(temporaryRoot, "settings.md");
    process.env.TASKY_SETTINGS_FILE = settingsFile;
    process.env.TASKY_VAULT_PATH = vaultPath;
    process.env.VAULT_ROOT = vaultPath;
    await writeFile(
      settingsFile,
      `vaultPath: ${vaultPath.replace(/\\/g, "/")}\ncolorMode: light\n\ntags:\n- Work | #AABBCC\n`,
      "utf8"
    );
    app = createApp();
  });

  afterAll(async () => {
    delete process.env.TASKY_SETTINGS_FILE;
    delete process.env.TASKY_VAULT_PATH;
    delete process.env.VAULT_ROOT;
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it("serves health information", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
  });

  it("serves the OpenAPI document", async () => {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths).toHaveProperty("/api/tasks");
  });

  it("uses the centralized error response for invalid task queries", async () => {
    const response = await request(app).get("/api/tasks/day?date=invalid");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Date must be a valid YYYY-MM-DD date" });
  });

  it("supports the task lifecycle, month query, and audit log through HTTP", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ date: "2026-06-15", title: "Integration task", time: "09:30" });
    expect(created.status).toBe(201);

    const taskId = created.body.id as string;
    const month = await request(app).get("/api/tasks/month?year=2026&month=6");
    expect(month.status).toBe(200);
    expect(month.body.tasks).toEqual([expect.objectContaining({ id: taskId })]);

    const updated = await request(app)
      .put(`/api/tasks/${taskId}`)
      .send({ date: "2026-06-15", title: "Updated integration task", time: "10:45" });
    expect(updated.status).toBe(200);

    expect((await request(app).post(`/api/tasks/${taskId}/complete`)).status).toBe(200);
    expect((await request(app).post(`/api/tasks/${taskId}/reopen`)).status).toBe(200);
    expect((await request(app).delete(`/api/tasks/${taskId}`)).status).toBe(204);
    expect((await request(app).delete(`/api/tasks/${taskId}`)).status).toBe(404);

    const auditLines = (await readFile(path.join(vaultPath, "audit.jsonl"), "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line).action);
    expect(auditLines).toEqual(["created", "updated", "completed", "reopened", "deleted"]);
  });

  it("serves settings and assistant chat list routes", async () => {
    const settings = await request(app).get("/api/settings");
    expect(settings.status).toBe(200);
    expect(settings.body).toMatchObject({ colorMode: "light" });

    const chats = await request(app).get("/api/assistant/chats");
    expect(chats.status).toBe(200);
    expect(chats.body).toEqual({ chats: [] });

    const missingChat = await request(app).get("/api/assistant/chats/missing-chat");
    expect(missingChat.status).toBe(404);
    expect(missingChat.body).toEqual({ error: "Chat not found" });
  });
});
