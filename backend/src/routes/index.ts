import { Router } from "express";
import { settingsRouter } from "./settings.routes.js";
import { tasksRouter } from "./tasks.routes.js";

export const apiRouter = Router();

apiRouter.use("/tasks", tasksRouter);
apiRouter.use("/settings", settingsRouter);
