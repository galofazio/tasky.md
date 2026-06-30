import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildRuntimeTemporalContext } from "../../../src/modules/assistant/runtimeContext.js";
import { buildStandardizedScheduleAnswer, queryDeterministicScheduleEvidence } from "../../../src/modules/assistant/scheduleLookup.js";

describe("deterministic schedule lookup", () => {
  afterEach(() => {
    delete process.env.VAULT_ROOT;
    delete process.env.USER_TIMEZONE;
  });

  it("returns tasks for resolved Wednesday (2026-03-11)", async () => {
    const temporaryVaultPath = await mkdtemp(path.join(os.tmpdir(), "tasky-schedule-"));
    process.env.VAULT_ROOT = temporaryVaultPath;
    process.env.USER_TIMEZONE = "America/Argentina/Buenos_Aires";

    await writeFile(
      path.join(temporaryVaultPath, "tasks.md"),
      [
        "- [ ] date=2026-03-09 | status=pending | order=1 | title=Pay rentttt | time=10:00 | description=Transfer via bank app | recurrence=monthly | location=Home | tag=Finance | notePath=Areas/Finance/Rent.md | id=task_001",
        "- [ ] date=2026-03-10 | status=pending | order=1 | title=Plan next sprint andthen plan the next one and the next | time=09:00 | description=gdhndfg | tag=Work | id=task_002",
        "- [ ] date=2026-03-11 | status=pending | order=4 | title=Go to the market | time=00:00 | location=Supermarket | tag=Errands | id=task_1772832017411_ol4kk1",
        ""
      ].join("\n"),
      "utf8"
    );

    const context = buildRuntimeTemporalContext("what do I have on Wednesday?", new Date("2026-03-09T12:00:00.000Z"));
    const evidence = await queryDeterministicScheduleEvidence("what do I have on Wednesday?", context);

    expect(evidence).not.toBeNull();
    expect(evidence?.resolvedDates).toEqual(expect.arrayContaining([expect.objectContaining({ startDate: "2026-03-11" })]));
    expect(evidence?.matchedTasks).toHaveLength(1);
    expect(evidence?.matchedTasks[0]).toMatchObject({
      date: "2026-03-11",
      title: "Go to the market",
      sourcePath: "tasks.md",
      sourceLine: 3
    });
  });
});

describe("standardized schedule formatting", () => {
  it("formats single-task answers with description/tag lines", () => {
    const reply = buildStandardizedScheduleAnswer({
      resolvedDates: [{ phrase: "friday", label: "friday", startDate: "2026-03-13", ambiguous: false }],
      searchedFiles: ["tasks.md"],
      matchedTasks: [
        {
          id: "task_1",
          date: "2026-03-13",
          title: "Mark all done",
          status: "pending",
          sourcePath: "tasks.md",
          sourceLine: 1
        }
      ]
    });

    expect(reply).toBe("Mark all done (Fri, March 13): pending\n- Description: -\n- Tag: -\n- Priority: medium");
  });

  it("formats multi-task answers as list lines", () => {
    const reply = buildStandardizedScheduleAnswer({
      resolvedDates: [{ phrase: "friday", label: "friday", startDate: "2026-03-13", ambiguous: false }],
      searchedFiles: ["tasks.md"],
      matchedTasks: [
        {
          id: "task_1",
          date: "2026-03-13",
          title: "A",
          status: "pending",
          sourcePath: "tasks.md",
          sourceLine: 1
        },
        {
          id: "task_2",
          date: "2026-03-14",
          title: "B",
          status: "completed",
          sourcePath: "tasks.md",
          sourceLine: 2
        }
      ]
    });

    expect(reply).toBe("- A (Fri, March 13): pending\n- B (Sat, March 14): completed");
  });
});
