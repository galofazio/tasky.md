import { Router } from "express";
import {
  completeTaskHandler,
  createTaskHandler,
  deleteTaskHandler,
  listDayTasks,
  listMonthTasks,
  listOverdueTasks,
  listTasks,
  listWeekTasks,
  reopenTaskHandler,
  updateCompletedTaskHandler,
  updateTaskHandler
} from "./tasks.controller.js";
import { asyncHandler } from "../../shared/http/asyncHandler.js";

export const tasksRouter = Router();

tasksRouter.get("/", asyncHandler(listTasks));
tasksRouter.get("/week", asyncHandler(listWeekTasks));
tasksRouter.get("/overdue", asyncHandler(listOverdueTasks));
tasksRouter.get("/day", asyncHandler(listDayTasks));
tasksRouter.get("/month", asyncHandler(listMonthTasks));
tasksRouter.post("/", asyncHandler(createTaskHandler));
tasksRouter.put("/:id", asyncHandler(updateTaskHandler));
tasksRouter.put("/:id/completed", asyncHandler(updateCompletedTaskHandler));
tasksRouter.delete("/:id", asyncHandler(deleteTaskHandler));
tasksRouter.post("/:id/complete", asyncHandler(completeTaskHandler));
tasksRouter.post("/:id/reopen", asyncHandler(reopenTaskHandler));
