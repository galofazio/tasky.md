import type { RequestHandler } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/modules/assistant/runAgent.js", () => ({
  runAgent: vi.fn()
}));
vi.mock("../../../src/modules/assistant/chatHistory.repository.js", () => ({
  loadChatHistory: vi.fn(),
  loadExistingChatHistory: vi.fn(),
  listChatSummaries: vi.fn(),
  appendChatExchange: vi.fn(),
  deleteChatHistory: vi.fn()
}));

import { assistantRouter } from "../../../src/modules/assistant/assistant.routes.js";
import {
  appendChatExchange,
  deleteChatHistory,
  listChatSummaries,
  loadChatHistory,
  loadExistingChatHistory
} from "../../../src/modules/assistant/chatHistory.repository.js";
import { runAgent } from "../../../src/modules/assistant/runAgent.js";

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
    vi.mocked(loadChatHistory).mockResolvedValue({
      chatId: "chat_1",
      title: "Summarize my week",
      createdAt: "2026-03-09T12:00:00.000Z",
      updatedAt: "2026-03-09T12:00:00.000Z",
      entries: []
    });
    vi.mocked(runAgent).mockResolvedValue({ reply: "Assistant reply", resolvedDates: [], didMutateTasks: false });
    const givenHandler = givenRouteHandler("/chat", "post");
    const givenContext = givenExpressContext({ body: { message: "Summarize my week" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    expect(loadChatHistory).toHaveBeenCalledWith(undefined, { seedMessage: "Summarize my week" });
    thenRunAgentWasCalledWith({ message: "Summarize my week", chatHistory: [] });
    expect(appendChatExchange).toHaveBeenCalledWith("chat_1", "Summarize my week", "Assistant reply");
    thenResponseJsonWasCalledWith(givenContext.response.json, {
      chatId: "chat_1",
      chatTitle: "Summarize my week",
      reply: "Assistant reply",
      resolvedDates: [],
      didMutateTasks: false,
      durationMs: 0
    });
  });

  it("returns chat list on GET /chats", async () => {
    vi.mocked(listChatSummaries).mockResolvedValue([
      {
        chatId: "chat_1",
        title: "Weekly review",
        createdAt: "2026-03-09T12:00:00.000Z",
        updatedAt: "2026-03-09T12:00:00.000Z",
        messageCount: 4
      }
    ]);
    const givenHandler = givenRouteHandler("/chats", "get");
    const givenContext = givenExpressContext();

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenResponseJsonWasCalledWith(givenContext.response.json, {
      chats: [
        {
          chatId: "chat_1",
          title: "Weekly review",
          createdAt: "2026-03-09T12:00:00.000Z",
          updatedAt: "2026-03-09T12:00:00.000Z",
          messageCount: 4
        }
      ]
    });
  });

  it("returns one chat history on GET /chats/:chatId", async () => {
    vi.mocked(loadExistingChatHistory).mockResolvedValue({
      chatId: "chat_1",
      title: "Weekly review",
      createdAt: "2026-03-09T12:00:00.000Z",
      updatedAt: "2026-03-09T12:00:00.000Z",
      entries: [{ role: "user", content: "hello", timestamp: "2026-03-09T12:00:00.000Z" }]
    });
    const givenHandler = givenRouteHandler("/chats/:chatId", "get");
    const givenContext = givenExpressContext({ params: { chatId: "chat_1" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenResponseJsonWasCalledWith(givenContext.response.json, {
      chatId: "chat_1",
      chatTitle: "Weekly review",
      createdAt: "2026-03-09T12:00:00.000Z",
      updatedAt: "2026-03-09T12:00:00.000Z",
      messages: [{ role: "user", content: "hello", timestamp: "2026-03-09T12:00:00.000Z" }]
    });
  });

  it("deletes one chat history on DELETE /chats/:chatId", async () => {
    vi.mocked(deleteChatHistory).mockResolvedValue();
    const givenHandler = givenRouteHandler("/chats/:chatId", "delete");
    const givenContext = givenExpressContext({ params: { chatId: "chat_1" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    expect(deleteChatHistory).toHaveBeenCalledWith("chat_1");
    expect(givenContext.response.status).toHaveBeenCalledWith(204);
    expect(givenContext.response.send).toHaveBeenCalledWith();
  });
});

function givenRouteHandler(path: string, method: "post" | "get" | "delete"): RequestHandler {
  const layer = assistantRouter.stack.find((stackLayer) => stackLayer.route?.path === path && stackLayer.route?.methods?.[method]);
  return layer?.route?.stack?.[0]?.handle;
}

function givenExpressContext(overrides?: { body?: unknown; params?: unknown }) {
  const request = { body: overrides?.body, params: overrides?.params } as unknown as Parameters<RequestHandler>[0];
  const responseStatus = vi.fn().mockReturnThis();
  const response = {
    json: vi.fn(),
    status: responseStatus,
    send: vi.fn()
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

function thenRunAgentWasCalledWith(input: unknown): void {
  expect(runAgent).toHaveBeenCalledWith(input);
}

function thenResponseJsonWasCalledWith(jsonSpy: ReturnType<typeof vi.fn>, payload: unknown): void {
  expect(jsonSpy).toHaveBeenCalledWith(payload);
}
