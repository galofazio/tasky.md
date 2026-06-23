import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const processes = [
  spawn(npmCommand, ["run", "dev"], {
    cwd: path.join(root, "backend"),
    stdio: "inherit"
  }),
  spawn(npmCommand, ["run", "dev"], {
    cwd: path.join(root, "frontend"),
    stdio: "inherit"
  })
];

let isShuttingDown = false;

function stopAll(exitCode = 0) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  for (const child of processes) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exitCode = exitCode;
}

for (const child of processes) {
  child.on("exit", (code) => {
    if (!isShuttingDown) {
      stopAll(code ?? 0);
    }
  });
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
