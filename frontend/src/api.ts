import type {
  AssistantChatHistoryResponse,
  AssistantChatSummary,
  AssistantChatResponse,
  AllTasksResponse,
  DayTasksResponse,
  MonthResponse,
  OverdueResponse,
  Settings,
  Task,
  TaskInput,
  WeekResponse
} from "./types";

const API_BASE_URL = "http://localhost:3001/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json"
    },
    ...init
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => ({ error: "Request failed" }))) as { error?: string };
    throw new Error(error.error ?? "Request failed");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  getAllTasks: () => request<AllTasksResponse>("/tasks"),
  getWeekTasks: () => request<WeekResponse>("/tasks/week"),
  getOverdueTasks: () => request<OverdueResponse>("/tasks/overdue"),
  getTasksForDate: (date: string) => request<DayTasksResponse>(`/tasks/day?date=${date}`),
  getMonthTasks: (year: number, month: number) =>
    request<MonthResponse>(`/tasks/month?year=${year}&month=${month}`),
  createTask: (task: TaskInput) =>
    request<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify(task)
    }),
  updateTask: (id: string, task: TaskInput) =>
    request<Task>(`/tasks/${id}`, {
      method: "PUT",
      body: JSON.stringify(task)
    }),
  deleteTask: (id: string) =>
    request<void>(`/tasks/${id}`, {
      method: "DELETE"
    }),
  completeTask: (id: string) =>
    request<Task>(`/tasks/${id}/complete`, {
      method: "POST"
    }),
  reopenTask: (id: string) =>
    request<Task>(`/tasks/${id}/reopen`, {
      method: "POST"
    }),
  getSettings: () => request<Settings>("/settings"),
  updateSettings: (settings: Settings) =>
    request<Settings>("/settings", {
      method: "PUT",
      body: JSON.stringify(settings)
    }),
  chatWithAssistant: (message: string, chatId?: string) =>
    request<AssistantChatResponse>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, chatId })
    }),
  getAssistantChats: () => request<{ chats: AssistantChatSummary[] }>("/assistant/chats"),
  getAssistantChatHistory: (chatId: string) => request<AssistantChatHistoryResponse>(`/assistant/chats/${chatId}`)
};
