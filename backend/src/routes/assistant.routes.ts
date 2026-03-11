import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Router } from "express";
import { z } from "zod";
import { appendChatExchange, listChatSummaries, loadChatHistory, loadExistingChatHistory } from "../assistant/chatHistory.js";
import { runAgent } from "../assistant/runAgent.js";

const assistantChatSchema = z.object({
  message: z.string().trim().min(1),
  chatId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{1,120}$/)
    .optional()
});
const assistantChatParamsSchema = z.object({
  chatId: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,120}$/)
});

export const assistantRouter = Router();

function createAsyncRouteHandler(handler: RequestHandler): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

assistantRouter.post(
  "/chat",
  createAsyncRouteHandler(async (request, response) => {
    const { message, chatId: requestedChatId } = assistantChatSchema.parse(request.body);
    const startedAt = Date.now();
    const chatHistory = await loadChatHistory(requestedChatId, { seedMessage: message });
    const result = await runAgent({ message, chatHistory: chatHistory.entries });
    await appendChatExchange(chatHistory.chatId, message, result.reply);
    response.json({
      chatId: chatHistory.chatId,
      chatTitle: chatHistory.title,
      ...result,
      durationMs: Date.now() - startedAt
    });
  })
);

assistantRouter.get(
  "/chats",
  createAsyncRouteHandler(async (_request, response) => {
    const chats = await listChatSummaries();
    response.json({ chats });
  })
);

assistantRouter.get(
  "/chats/:chatId",
  createAsyncRouteHandler(async (request, response) => {
    const { chatId } = assistantChatParamsSchema.parse(request.params);
    const chat = await loadExistingChatHistory(chatId);
    response.json({
      chatId: chat.chatId,
      chatTitle: chat.title,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
      messages: chat.entries
    });
  })
);
