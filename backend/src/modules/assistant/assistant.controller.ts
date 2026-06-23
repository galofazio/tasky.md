import type { Request, Response } from "express";
import { z } from "zod";
import {
  deleteAssistantChat,
  getAssistantChatHistory,
  getAssistantChats,
  sendAssistantMessage
} from "./assistant.service.js";

const assistantChatSchema = z.object({
  message: z.string().trim().min(1),
  chatId: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,120}$/).optional()
});

const assistantChatParamsSchema = z.object({
  chatId: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,120}$/)
});

export async function createAssistantReply(request: Request, response: Response): Promise<void> {
  const { message, chatId: requestedChatId } = assistantChatSchema.parse(request.body);
  response.json(await sendAssistantMessage(message, requestedChatId));
}

export async function listAssistantChats(_request: Request, response: Response): Promise<void> {
  response.json(await getAssistantChats());
}

export async function getAssistantChat(request: Request, response: Response): Promise<void> {
  const { chatId } = assistantChatParamsSchema.parse(request.params);
  response.json(await getAssistantChatHistory(chatId));
}

export async function deleteAssistantChatHandler(request: Request, response: Response): Promise<void> {
  const { chatId } = assistantChatParamsSchema.parse(request.params);
  await deleteAssistantChat(chatId);
  response.status(204).send();
}
