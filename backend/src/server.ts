import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { ensureDefaultSettings } from "./modules/settings/index.js";
import { getBackendPort } from "./shared/config/environment.js";

function loadEnvironment(): void {
  const currentFilePath = fileURLToPath(import.meta.url);
  const backendRootPath = path.resolve(path.dirname(currentFilePath), "..");
  dotenv.config({ path: path.join(backendRootPath, ".env"), override: false });
}

export async function startServer(): Promise<void> {
  loadEnvironment();
  await ensureDefaultSettings();

  const port = getBackendPort();
  const app = createApp();
  app.listen(port, () => {
    console.log(`Tasky backend listening on http://localhost:${port}`);
  });
}
