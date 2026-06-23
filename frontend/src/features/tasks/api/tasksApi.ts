import { apiRequest } from "../../../shared/api/httpClient";
import type {
  AllTasksResponse,
  DayTasksResponse,
  MonthResponse,
  OverdueResponse,
  Task,
  TaskInput,
  WeekResponse
} from "../types/task.types";

export const tasksApi = {
  getAllTasks: () => apiRequest<AllTasksResponse>("/tasks"),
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
