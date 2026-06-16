import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { getAssistantVaultRoot, getTaskVaultPathOverride, getUserTimeZone } from "../shared/config/environment.js";
import { serializeTask } from "../modules/tasks/taskSerializer.js";
import type { Task } from "../modules/tasks/task.type.js";

type SeedVaultContent = {
  tasks: Task[];
  completedTasks: Task[];
  settings: string;
};

const seedTags = [
  { title: "work", hex: "#B8D8BA" },
  { title: "personal", hex: "#F4C7AB" },
  { title: "finance", hex: "#C7D3F4" },
  { title: "errands", hex: "#F2D388" }
];

function getZonedDateParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day)
  };
}

function formatDate(parts: { year: number; month: number; day: number }): string {
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function addDaysToZonedDate(parts: { year: number; month: number; day: number }, days: number): string {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days, 12));
  return formatDate({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate()
  });
}

function buildTask(seedDate: string, order: number, title: string, extra?: Partial<Task>): Task {
  return {
    id: `seed_${seedDate}_${order}`,
    date: seedDate,
    order,
    title,
    status: "pending",
    ...extra
  };
}

function buildSettingsContent(vaultPath: string): string {
  const lines = [`vaultPath: ${vaultPath.replace(/\\/g, "/")}`, "colorMode: light", "", "tags:"];
  for (const tag of seedTags) {
    lines.push(`- ${tag.title} | ${tag.hex}`);
  }
  return `${lines.join("\n")}\n`;
}

export function buildSeedVaultContent(now = new Date(), timeZone = getUserTimeZone(), vaultPath = getSeedVaultPath()): SeedVaultContent {
  const todayParts = getZonedDateParts(now, timeZone);
  const dates = Array.from({ length: 7 }, (_, index) => addDaysToZonedDate(todayParts, index));
  const completedAt = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

  return {
    tasks: [
      buildTask(dates[0], 1, "Review the weekly plan", {
        time: "09:00",
        tag: "work",
        description: "Seed task created for the current week"
      }),
      buildTask(dates[0], 2, "Pay shared services", {
        time: "18:30",
        tag: "finance"
      }),
      buildTask(dates[1], 1, "Prepare project notes", {
        status: "inprogress",
        time: "10:00",
        tag: "work"
      }),
      buildTask(dates[2], 1, "Buy groceries", {
        time: "17:00",
        tag: "errands"
      }),
      buildTask(dates[3], 1, "Exercise break", {
        time: "08:00",
        tag: "personal",
        recurrence: "weekly(1)"
      }),
      buildTask(dates[5], 1, "Plan next week", {
        time: "11:00",
        tag: "work"
      })
    ],
    completedTasks: [
      {
        id: `seed_${dates[0]}_done`,
        date: dates[0],
        title: "Open Tasky demo vault",
        status: "completed",
        tag: "personal",
        completedAt
      }
    ],
    settings: buildSettingsContent(vaultPath)
  };
}

function getSeedVaultPath(): string {
  return getTaskVaultPathOverride() ?? getAssistantVaultRoot();
}

function isForceEnabled(): boolean {
  return process.env.SEED_FORCE?.trim().toLowerCase() === "true";
}

async function readIfExists(filePath: string): Promise<string> {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

async function shouldSeedVault(vaultPath: string): Promise<boolean> {
  if (isForceEnabled()) {
    return true;
  }

  const files = ["tasks.md", "completedTasks.md"];
  const contents = await Promise.all(files.map((fileName) => readIfExists(path.join(vaultPath, fileName))));
  if (contents.some((content) => content.trim().length > 0)) {
    console.log("Vault already has tasks. Skipping seed. Use SEED_FORCE=true to overwrite task files.");
    return false;
  }

  return true;
}

async function writeSeedVault(): Promise<void> {
  const vaultPath = getSeedVaultPath();
  const content = buildSeedVaultContent(new Date(), getUserTimeZone(), vaultPath);
  await mkdir(vaultPath, { recursive: true });
  if (!(await shouldSeedVault(vaultPath))) {
    return;
  }

  await Promise.all([
    writeFile(path.join(vaultPath, "tasks.md"), `${content.tasks.map(serializeTask).join("\n")}\n`, "utf8"),
    writeFile(
      path.join(vaultPath, "completedTasks.md"),
      `${content.completedTasks.map(serializeTask).join("\n")}\n`,
      "utf8"
    ),
    writeFile(path.join(vaultPath, "settings.md"), content.settings, "utf8"),
    writeFile(path.join(vaultPath, "audit.jsonl"), "", "utf8"),
    mkdir(path.join(vaultPath, "assistant"), { recursive: true })
  ]);

  console.log(`Seeded ${content.tasks.length} pending tasks and ${content.completedTasks.length} completed task in ${vaultPath}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeSeedVault().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
