import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { apiRouter } from "./routes/index.js";
import { ensureDefaultSettings, getSettingsFilePath } from "./services/settings.service.js";

const indexFilePath = fileURLToPath(import.meta.url);
const backendRootPath = path.resolve(path.dirname(indexFilePath), "..");
dotenv.config({
  path: path.join(backendRootPath, ".env"),
  override: true
});

const app = express();
const port = Number(process.env.PORT ?? 3001);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error";
}

function resolveErrorStatusCode(message: string): number {
  return /not found/i.test(message) ? 404 : 400;
}

await ensureDefaultSettings();

app.use(cors());
app.use(express.json());

app.get("/health", (_request, response) => {
  response.json({ ok: true, settingsFile: getSettingsFilePath() });
});

app.use("/api", apiRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  const message = getErrorMessage(error);
  const status = resolveErrorStatusCode(message);
  response.status(status).json({ error: message });
});

app.listen(port, () => {
  console.log(`Tasky backend listening on http://localhost:${port}`);
});
