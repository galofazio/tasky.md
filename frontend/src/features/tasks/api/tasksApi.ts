import { apiRequest } from "../../../shared/api/httpClient";
import type {
  AllTasksResponse,
  DayTasksResponse,
  MonthResponse,
  OverdueResponse,
  Task,
  TaskInput,
  TaskQuery,
  WeekResponse
} from "../types/task.types";

function buildTasksQuery(query: TaskQuery = {}): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  query.statuses?.forEach((value) => params.append("status", value));
  query.priorities?.forEach((value) => params.append("priority", value));
  query.tags?.forEach((value) => params.append("tag", value));
  if (query.date) params.set("date", query.date);
  if (query.year !== undefined) params.set("year", String(query.year));
  if (query.month !== undefined) params.set("month", String(query.month));
  if (query.dateFrom) params.set("dateFrom", query.dateFrom);
  if (query.dateTo) params.set("dateTo", query.dateTo);
  if (query.sort) params.set("sort", query.sort);
  if (query.direction) params.set("direction", query.direction);
  const search = params.toString();
  return search ? `?${search}` : "";
}

export const tasksApi = {
  getAllTasks: (query?: TaskQuery) => apiRequest<AllTasksResponse>(`/tasks${buildTasksQuery(query)}`),
  getWeekTasks: () => apiRequest<WeekResponse>("/tasks/week"),
  getOverdueTasks: () => apiRequest<OverdueResponse>("/tasks/overdue"),
  getTasksForDate: (date: string) => apiRequest<DayTasksResponse>(`/tasks/day?date=${date}`),
  getMonthTasks: (year: number, month: number) =>
    apiRequest<MonthResponse>(`/tasks/month?year=${year}&month=${month}`),
  createTask: (task: TaskInput) =>
    apiRequest<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify(task)
    }),
  updateTask: (id: string, task: TaskInput) =>
    apiRequest<Task>(`/tasks/${id}`, {
      method: "PUT",
      body: JSON.stringify(task)
    }),
  updateCompletedTask: (id: string, task: TaskInput) =>
    apiRequest<Task>(`/tasks/${id}/completed`, {
      method: "PUT",
      body: JSON.stringify(task)
    }),
  deleteTask: (id: string) =>
    apiRequest<void>(`/tasks/${id}`, {
      method: "DELETE"
    }),
  completeTask: (id: string) =>
    apiRequest<Task>(`/tasks/${id}/complete`, {
      method: "POST"
    }),
  reopenTask: (id: string) =>
    apiRequest<Task>(`/tasks/${id}/reopen`, {
      method: "POST"
    })
};
