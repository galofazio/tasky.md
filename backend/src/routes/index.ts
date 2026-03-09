import { Router } from "express";
import { assistantRouter } from "./assistant.routes.js";
import { settingsRouter } from "./settings.routes.js";
import { tasksRouter } from "./tasks.routes.js";

export const apiRouter = Router();

apiRouter.use("/tasks", tasksRouter);
apiRouter.use("/settings", settingsRouter);
apiRouter.use("/assistant", assistantRouter);
