import type { Request, Response } from "express";
import {
  completeTask,
  createTask,
  deleteTask,
  getAllTasks,
  getMonthTasks,
  getOverdueTasks,
  getTasksForDate,
  getWeekTasks,
  reopenTask,
  updateCompletedTask,
  updateTask
} from "./task.service.js";
import { dayQuerySchema, monthQuerySchema, tasksQuerySchema } from "./task.schema.js";
import type { TaskQuery } from "./task-query.type.js";
import { BadRequestError } from "../../shared/http/httpError.js";

function parseDateQuery(request: Request): string {
  return dayQuerySchema.parse(request.query).date;
}

function parseMonthQuery(request: Request): { year: number; month: number } {
  return monthQuerySchema.parse(request.query);
}

function parseTaskId(request: Request): string {
  const rawId = request.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    throw new BadRequestError("Invalid task id");
  }
  return id;
}

export async function listTasks(_request: Request, response: Response): Promise<void> {
  const parsed = tasksQuerySchema.parse(_request.query);
  const query: TaskQuery = {
    q: parsed.q,
    statuses: parsed.status,
    priorities: parsed.priority,
    tags: parsed.tag,
    date: parsed.date,
    year: parsed.year,
    month: parsed.month,
    dateFrom: parsed.dateFrom,
    dateTo: parsed.dateTo,
    sort: parsed.sort,
    direction: parsed.direction
  };
  response.json(await getAllTasks(query));
}

export async function listWeekTasks(_request: Request, response: Response): Promise<void> {
  response.json(await getWeekTasks());
}

export async function listOverdueTasks(_request: Request, response: Response): Promise<void> {
  response.json({ tasks: await getOverdueTasks() });
}

export async function listDayTasks(request: Request, response: Response): Promise<void> {
  response.json(await getTasksForDate(parseDateQuery(request)));
}

export async function listMonthTasks(request: Request, response: Response): Promise<void> {
  const { year, month } = parseMonthQuery(request);
  response.json(await getMonthTasks(year, month));
}

export async function createTaskHandler(request: Request, response: Response): Promise<void> {
  response.status(201).json(await createTask(request.body));
}

export async function updateTaskHandler(request: Request, response: Response): Promise<void> {
  response.json(await updateTask(parseTaskId(request), request.body));
}

export async function updateCompletedTaskHandler(request: Request, response: Response): Promise<void> {
  response.json(await updateCompletedTask(parseTaskId(request), request.body));
}

export async function deleteTaskHandler(request: Request, response: Response): Promise<void> {
  await deleteTask(parseTaskId(request));
  response.status(204).send();
}

export async function completeTaskHandler(request: Request, response: Response): Promise<void> {
  response.json(await completeTask(parseTaskId(request)));
}

export async function reopenTaskHandler(request: Request, response: Response): Promise<void> {
  response.json(await reopenTask(parseTaskId(request)));
}
