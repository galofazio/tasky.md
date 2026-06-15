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
  updateTask
} from "./task.service.js";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function parseDateQuery(request: Request): string {
  const date = String(request.query.date ?? "");
  if (!datePattern.test(date)) {
    throw new Error("Invalid date");
  }
  return date;
}

function parseMonthQuery(request: Request): { year: number; month: number } {
  const year = Number(request.query.year);
  const month = Number(request.query.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid year or month");
  }
  return { year, month };
}

function parseTaskId(request: Request): string {
  const rawId = request.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    throw new Error("Invalid task id");
  }
  return id;
}

export async function listTasks(_request: Request, response: Response): Promise<void> {
  response.json(await getAllTasks());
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
