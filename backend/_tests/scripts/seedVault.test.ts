import { describe, expect, it } from "vitest";
import { buildSeedVaultContent } from "../../src/scripts/seedVault.js";

describe("seed vault", () => {
  it("builds tasks from the supplied current date instead of hardcoded dates", () => {
    const seed = buildSeedVaultContent(new Date("2026-06-16T15:00:00.000Z"), "UTC", "/app/vault");

    expect(seed.tasks.map((task) => task.date)).toEqual([
      "2026-06-16",
      "2026-06-16",
      "2026-06-17",
      "2026-06-18",
      "2026-06-19",
      "2026-06-21"
    ]);
    expect(seed.completedTasks[0]?.date).toBe("2026-06-16");
  });

  it("uses stable seed ids so rerunning with force replaces the same demo data", () => {
    const firstSeed = buildSeedVaultContent(new Date("2026-06-16T15:00:00.000Z"), "UTC", "/app/vault");
    const secondSeed = buildSeedVaultContent(new Date("2026-06-16T16:00:00.000Z"), "UTC", "/app/vault");

    expect(firstSeed.tasks.map((task) => task.id)).toEqual(secondSeed.tasks.map((task) => task.id));
  });
});

