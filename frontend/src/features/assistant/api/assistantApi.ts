import { apiRequest } from "../../../shared/api/httpClient";
import type {
  AssistantChatHistoryResponse,
  AssistantChatResponse,
  AssistantChatSummary
} from "../types/assistant.types";

export const assistantApi = {
  chat: (message: string, chatId?: string) =>
    apiRequest<AssistantChatResponse>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, chatId })
    }),
  listChats: () => apiRequest<{ chats: AssistantChatSummary[] }>("/assistant/chats"),
  getChatHistory: (chatId: string) =>
    apiRequest<AssistantChatHistoryResponse>(`/assistant/chats/${chatId}`),
  deleteChat: (chatId: string) =>
    apiRequest<void>(`/assistant/chats/${chatId}`, {
      method: "DELETE"
    })
};
