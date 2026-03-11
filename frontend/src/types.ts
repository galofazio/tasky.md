export type TaskStatus = "pending" | "inprogress" | "completed";

export type Task = {
  id: string;
  date: string;
  title: string;
  order?: number;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
  completedAt?: string;
  status: TaskStatus;
};

export type TaskInput = {
  date: string;
  title: string;
  status?: TaskStatus;
  order?: number;
  time?: string;
  description?: string;
  recurrence?: string;
  location?: string;
  tag?: string;
  notePath?: string;
};

export type TagSetting = {
  title: string;
  hex: string;
};

export type ColorMode = "light" | "dark";

export type Settings = {
  vaultPath: string;
  tags: TagSetting[];
  colorMode: ColorMode;
};

export type WeekResponse = {
  overdue: Task[];
  days: Array<{ date: string; tasks: Task[] }>;
};

export type DayTasksResponse = {
  date: string;
  pending: Task[];
  completed: Task[];
};

export type OverdueResponse = {
  tasks: Task[];
};

export type MonthResponse = {
  year: number;
  month: number;
  tasks: Task[];
};

export type AllTasksResponse = {
  pending: Task[];
  completed: Task[];
};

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
