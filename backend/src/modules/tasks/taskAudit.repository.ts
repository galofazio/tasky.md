import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { resolveTaskVaultPath } from "./task.dependencies.js";
import type { TaskAuditEvent, TaskAuditEventInput } from "./task-audit.type.js";

const AUDIT_FILE_NAME = "audit.jsonl";

export async function appendTaskAuditEvents(
  events: TaskAuditEventInput[],
  configuredVaultPath?: string
): Promise<void> {
  if (!events.length) {
    return;
  }

  const vaultPath = configuredVaultPath ?? (await resolveTaskVaultPath());
  await mkdir(vaultPath, { recursive: true });
  const timestamp = new Date().toISOString();
  const serializedEvents = events
    .map<TaskAuditEvent>((event) => ({ timestamp, ...event }))
    .map((event) => JSON.stringify(event))
    .join("\n");

  await appendFile(path.join(vaultPath, AUDIT_FILE_NAME), `${serializedEvents}\n`, "utf8");
}
