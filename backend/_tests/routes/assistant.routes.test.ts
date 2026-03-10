import type { RequestHandler } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/assistant/runAgent.js", () => ({
  runAgent: vi.fn()
}));

import { runAgent } from "../../src/assistant/runAgent.js";
import { assistantRouter } from "../../src/routes/assistant.routes.js";

describe("assistant routes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-09T12:00:00.000Z"));
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns assistant reply on POST /chat", async () => {
    vi.mocked(runAgent).mockResolvedValue({ reply: "Assistant reply", resolvedDates: [], didMutateTasks: false });
    const givenHandler = givenRouteHandler("/chat", "post");
    const givenContext = givenExpressContext({ body: { message: "Summarize my week" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenRunAgentWasCalledWith("Summarize my week");
    thenResponseJsonWasCalledWith(givenContext.response.json, {
      reply: "Assistant reply",
      resolvedDates: [],
      didMutateTasks: false,
      durationMs: 0
    });
  });
});

function givenRouteHandler(path: string, method: "post"): RequestHandler {
  const layer = assistantRouter.stack.find((stackLayer) => stackLayer.route?.path === path && stackLayer.route?.methods?.[method]);
  return layer?.route?.stack?.[0]?.handle;
}

function givenExpressContext(overrides?: { body?: unknown }) {
  const request = { body: overrides?.body } as unknown as Parameters<RequestHandler>[0];
  const response = {
    json: vi.fn()
  } as unknown as Parameters<RequestHandler>[1];
  const next = vi.fn() as Parameters<RequestHandler>[2];

  return { request, response, next };
}

async function whenCallingRouteHandler(
  handler: RequestHandler,
  context: ReturnType<typeof givenExpressContext>
): Promise<void> {
  await handler(context.request, context.response, context.next);
}

function thenRunAgentWasCalledWith(message: string): void {
  expect(runAgent).toHaveBeenCalledWith(message);
}

function thenResponseJsonWasCalledWith(jsonSpy: ReturnType<typeof vi.fn>, payload: unknown): void {
  expect(jsonSpy).toHaveBeenCalledWith(payload);
}
