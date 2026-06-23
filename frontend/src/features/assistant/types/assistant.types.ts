export type AssistantChatResponse = {
  chatId: string;
  chatTitle: string;
  reply: string;
  durationMs?: number;
  didMutateTasks?: boolean;
  resolvedDates: Array<{
    phrase: string;
    label: string;
    startDate: string;
    endDate?: string;
    ambiguous: boolean;
  }>;
};

export type AssistantChatSummary = {
  chatId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
};

export type AssistantChatHistoryResponse = {
  chatId: string;
  chatTitle: string;
  createdAt: string;
  updatedAt: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
    timestamp: string;
  }>;
};
