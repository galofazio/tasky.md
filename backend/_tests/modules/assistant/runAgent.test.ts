import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const resolvedDates = [{ phrase: "Wednesday", label: "wednesday", startDate: "2026-03-11", ambiguous: false }];
  return {
    openAiCtor: vi.fn(),
    chatCreate: vi.fn(),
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

vi.mock("openai", () => {
  class OpenAIMock {
    chat = {
      completions: {
        create: mocks.chatCreate
      }
    };

    constructor(options: unknown) {
      mocks.openAiCtor(options);
    }
  }

  return { default: OpenAIMock };
});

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
    delete process.env.LM_STUDIO_MODEL;
    delete process.env.LM_STUDIO_BASE_URL;
    delete process.env.LM_STUDIO_API_KEY;
    mocks.chatCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: "You have 1 task on 2026-03-11."
          }
        }
      ]
    });
  });

  afterEach(() => {
    delete process.env.LM_STUDIO_API_KEY;
    delete process.env.LM_STUDIO_BASE_URL;
    delete process.env.LM_STUDIO_MODEL;
  });

  it("uses LM Studio defaults", async () => {
    const result = await runAgent({ message: "What do I have on Wednesday?", chatHistory: [] });

    expect(mocks.openAiCtor).toHaveBeenCalledWith({
      apiKey: "lm-studio",
      baseURL: "http://localhost:1234/v1"
    });
    expect(mocks.chatCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "qwen3-coder-30b"
      })
    );
    expect(result).toEqual({
      reply: "Go to the market (Wed, March 11): pending\n- Description: -\n- Tag: -",
      resolvedDates: mocks.runtimeContext.resolvedDates,
      didMutateTasks: false
    });
  });

  it("uses LM_STUDIO_MODEL override when provided", async () => {
    process.env.LM_STUDIO_MODEL = "local-coder";

    await runAgent({ message: "What do I have on Wednesday?", chatHistory: [] });

    expect(mocks.chatCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "local-coder"
      })
    );
  });
});
