import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Router } from "express";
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
} from "../services/task.service.js";

export const tasksRouter = Router();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function createAsyncRouteHandler(handler: RequestHandler): RequestHandler {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

function parseDateQueryOrThrow(request: Request): string {
  const date = String(request.query.date ?? "");
  if (!datePattern.test(date)) {
    throw new Error("Invalid date");
  }
  return date;
}

function parseMonthQueryOrThrow(request: Request): { year: number; month: number } {
  const year = Number(request.query.year);
  const month = Number(request.query.month);
  const isValidMonth = Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12;

  if (!isValidMonth) {
    throw new Error("Invalid year or month");
  }

  return { year, month };
}

function parseTaskIdParamOrThrow(request: Request): string {
  const rawId = request.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!id) {
    throw new Error("Invalid task id");
  }

  return id;
}

tasksRouter.get(
  "/",
  createAsyncRouteHandler(async (_request, response) => {
    response.json(await getAllTasks());
  })
);

tasksRouter.get(
  "/week",
  createAsyncRouteHandler(async (_request, response) => {
    response.json(await getWeekTasks());
  })
);

tasksRouter.get(
  "/overdue",
  createAsyncRouteHandler(async (_request, response) => {
    response.json({ tasks: await getOverdueTasks() });
  })
);

tasksRouter.get(
  "/day",
  createAsyncRouteHandler(async (request, response) => {
    const date = parseDateQueryOrThrow(request);
    response.json(await getTasksForDate(date));
  })
);

tasksRouter.get(
  "/month",
  createAsyncRouteHandler(async (request, response) => {
    const { year, month } = parseMonthQueryOrThrow(request);
    response.json(await getMonthTasks(year, month));
  })
);

tasksRouter.post(
  "/",
  createAsyncRouteHandler(async (request, response) => {
    response.status(201).json(await createTask(request.body));
  })
);

tasksRouter.put(
  "/:id",
  createAsyncRouteHandler(async (request, response) => {
    response.json(await updateTask(parseTaskIdParamOrThrow(request), request.body));
  })
);

tasksRouter.delete(
  "/:id",
  createAsyncRouteHandler(async (request, response) => {
    await deleteTask(parseTaskIdParamOrThrow(request));
    response.status(204).send();
  })
);

tasksRouter.post(
  "/:id/complete",
  createAsyncRouteHandler(async (request, response) => {
    response.json(await completeTask(parseTaskIdParamOrThrow(request)));
  })
);

tasksRouter.post(
  "/:id/reopen",
  createAsyncRouteHandler(async (request, response) => {
    response.json(await reopenTask(parseTaskIdParamOrThrow(request)));
  })
);
