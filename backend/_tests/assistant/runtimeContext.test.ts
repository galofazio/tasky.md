import { afterEach, describe, expect, it } from "vitest";
import { buildRuntimeTemporalContext } from "../../src/assistant/runtimeContext.js";

describe("runtime temporal context", () => {
  afterEach(() => {
    delete process.env.ASSISTANT_TIMEZONE;
  });

  it("resolves weekday and relative day references", () => {
    process.env.ASSISTANT_TIMEZONE = "America/Argentina/Buenos_Aires";
    const now = new Date("2026-03-09T12:00:00.000Z");
    const context = buildRuntimeTemporalContext("What do I have on Wednesday and tomorrow?", now);

    expect(context.localDate).toBe("2026-03-09");
    expect(context.resolvedDates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "wednesday", startDate: "2026-03-11" }),
        expect.objectContaining({ label: "tomorrow", startDate: "2026-03-10" })
      ])
    );
    expect(context.retrievalDateQueries).toEqual(
      expect.arrayContaining(["2026-03-11", "date=2026-03-11", "2026-03-10", "date=2026-03-10"])
    );
  });

  it("resolves next week to monday-sunday range", () => {
    process.env.ASSISTANT_TIMEZONE = "America/Argentina/Buenos_Aires";
    const now = new Date("2026-03-09T12:00:00.000Z");
    const context = buildRuntimeTemporalContext("Summarize next week", now);

    expect(context.resolvedDates).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: "next week", startDate: "2026-03-16", endDate: "2026-03-22" })])
    );
  });
});
