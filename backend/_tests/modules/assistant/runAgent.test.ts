import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const resolvedDates = [{ phrase: "Wednesday", label: "wednesday", startDate: "2026-03-11", ambiguous: false }];
  return {
    createAssistantProvider: vi.fn(),
    providerComplete: vi.fn(),
    runtimeContext: {
      nowIso: "2026-03-10T12:00:00.000Z",
      localDate: "2026-03-10",
      localTime: "09:00:00",
      timezone: "America/Argentina/Buenos_Aires",
      weekday: "Tuesday",
      resolvedDates,
      retrievalDateQueries: ["2026-03-11", "date=2026-03-11"]
    },
    scheduleEvidence: {
      resolvedDates,
      searchedFiles: ["tasks.md"],
      matchedTasks: [
        {
          id: "task_001",
          date: "2026-03-11",
          title: "Go to the market",
          status: "pending",
          sourcePath: "tasks.md",
          sourceLine: 4
        }
      ]
    }
  };
});

vi.mock("../../../src/modules/assistant/providers/providerFactory.js", () => ({
  createAssistantProvider: mocks.createAssistantProvider
}));

vi.mock("../../../src/modules/assistant/runtimeContext.js", () => ({
  buildRuntimeTemporalContext: vi.fn(() => mocks.runtimeContext),
  buildRuntimeContextInstruction: vi.fn(() => "Runtime temporal context stub")
}));

vi.mock("../../../src/modules/assistant/scheduleLookup.js", () => ({
  queryDeterministicScheduleEvidence: vi.fn(async () => mocks.scheduleEvidence),
  buildScheduleEvidenceInstruction: vi.fn(() => "Deterministic schedule evidence stub"),
  buildFallbackScheduleAnswer: vi.fn(() => "Fallback schedule answer"),
  buildStandardizedScheduleAnswer: vi.fn(
    () => "Go to the market (Wed, March 11): pending\n- Description: -\n- Tag: -"
  )
}));

import { runAgent } from "../../../src/modules/assistant/runAgent.js";

describe("runAgent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ASSISTANT_API_KEY;
    delete process.env.ASSISTANT_BASE_URL;
    delete process.env.ASSISTANT_MODEL;
    delete process.env.ASSISTANT_PROVIDER;
    mocks.createAssistantProvider.mockReturnValue({
      complete: mocks.providerComplete
    });
    mocks.providerComplete.mockResolvedValue({
      content: "You have 1 task on 2026-03-11.",
      toolCalls: []
    });
  });

  afterEach(() => {
    delete process.env.ASSISTANT_API_KEY;
    delete process.env.ASSISTANT_BASE_URL;
    delete process.env.ASSISTANT_MODEL;
    delete process.env.ASSISTANT_PROVIDER;
  });

  it("uses deterministic schedule evidence before returning schedule answers", async () => {
    const result = await runAgent({ message: "What do I have on Wednesday?", chatHistory: [] });

    expect(mocks.createAssistantProvider).toHaveBeenCalledWith();
    expect(mocks.providerComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        toolChoice: "none",
        messages: expect.arrayContaining([
          expect.objectContaining({ role: "system", content: "Deterministic schedule evidence stub" }),
          expect.objectContaining({ role: "user", content: "What do I have on Wednesday?" })
        ])
      })
    );
    expect(result).toEqual({
      reply: "Go to the market (Wed, March 11): pending\n- Description: -\n- Tag: -",
      resolvedDates: mocks.runtimeContext.resolvedDates,
      didMutateTasks: false
    });
  });

  it("delegates model calls through the configured assistant provider", async () => {
    await runAgent({ message: "What do I have on Wednesday?", chatHistory: [] });

    expect(mocks.createAssistantProvider).toHaveBeenCalledTimes(1);
    expect(mocks.providerComplete).toHaveBeenCalledTimes(1);
  });
});
