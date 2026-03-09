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
} from "./taskService.js";
import { getSettings, updateSettings } from "./settingsService.js";

export const apiRouter = Router();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

apiRouter.get("/tasks", async (_request, response, next) => {
  try {
    response.json(await getAllTasks());
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/tasks/week", async (_request, response, next) => {
  try {
    response.json(await getWeekTasks());
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/tasks/overdue", async (_request, response, next) => {
  try {
    response.json({ tasks: await getOverdueTasks() });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/tasks/day", async (request, response, next) => {
  try {
    const date = String(request.query.date ?? "");
    if (!datePattern.test(date)) {
      response.status(400).json({ error: "Invalid date" });
      return;
    }

    response.json(await getTasksForDate(date));
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/tasks/month", async (request, response, next) => {
  try {
    const year = Number(request.query.year);
    const month = Number(request.query.month);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      response.status(400).json({ error: "Invalid year or month" });
      return;
    }

    response.json(await getMonthTasks(year, month));
  } catch (error) {
    next(error);
  }
});

apiRouter.post("/tasks", async (request, response, next) => {
  try {
    response.status(201).json(await createTask(request.body));
  } catch (error) {
    next(error);
  }
});

apiRouter.put("/tasks/:id", async (request, response, next) => {
  try {
    response.json(await updateTask(request.params.id, request.body));
  } catch (error) {
    next(error);
  }
});

apiRouter.delete("/tasks/:id", async (request, response, next) => {
  try {
    await deleteTask(request.params.id);
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});

apiRouter.post("/tasks/:id/complete", async (request, response, next) => {
  try {
    response.json(await completeTask(request.params.id));
  } catch (error) {
    next(error);
  }
});

apiRouter.post("/tasks/:id/reopen", async (request, response, next) => {
  try {
    response.json(await reopenTask(request.params.id));
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/settings", async (_request, response, next) => {
  try {
    response.json(await getSettings());
  } catch (error) {
    next(error);
  }
});

apiRouter.put("/settings", async (request, response, next) => {
  try {
    response.json(await updateSettings(request.body));
  } catch (error) {
    next(error);
  }
});
