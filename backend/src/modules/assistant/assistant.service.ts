import {
  appendChatExchange,
  deleteChatHistory,
  listChatSummaries,
  loadChatHistory,
  loadExistingChatHistory
} from "./chatHistory.repository.js";
import { runAgent } from "./runAgent.js";

export async function sendAssistantMessage(message: string, requestedChatId?: string) {
  const startedAt = Date.now();
  const chatHistory = await loadChatHistory(requestedChatId, { seedMessage: message });
  const result = await runAgent({ message, chatHistory: chatHistory.entries });
  await appendChatExchange(chatHistory.chatId, message, result.reply);

  return {
    chatId: chatHistory.chatId,
    chatTitle: chatHistory.title,
    ...result,
    durationMs: Date.now() - startedAt
  };
}

export async function getAssistantChats() {
  return { chats: await listChatSummaries() };
}

export async function getAssistantChatHistory(chatId: string) {
  const chat = await loadExistingChatHistory(chatId);
  return {
    chatId: chat.chatId,
    chatTitle: chat.title,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
    messages: chat.entries
  };
}

export async function deleteAssistantChat(chatId: string): Promise<void> {
  await deleteChatHistory(chatId);
}
