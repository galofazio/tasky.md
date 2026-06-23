import cors from "cors";
import express from "express";
import { assistantRouter } from "./modules/assistant/index.js";
import { getSettings, getSettingsFilePath, settingsRouter } from "./modules/settings/index.js";
import { configureTasksModule, tasksRouter } from "./modules/tasks/index.js";
import { registerSwagger } from "./shared/docs/swagger.js";
import { errorHandler } from "./shared/http/errorHandler.js";

export function createApp(): express.Express {
  const app = express();
  configureTasksModule({
    getVaultPath: async () => (await getSettings()).vaultPath
  });

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_request, response) => {
    response.json({ ok: true, settingsFile: getSettingsFilePath() });
  });

  registerSwagger(app);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/assistant", assistantRouter);
  app.use(errorHandler);

  return app;
}
