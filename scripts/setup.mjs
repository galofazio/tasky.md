import { copyFile, access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const forceInstall = process.argv.includes("--install");

async function exists(filePath) {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(" ")} failed with exit code ${code ?? 1}`));
    });
  });
}

async function ensureEnvFile(projectPath) {
  const envExamplePath = path.join(projectPath, ".env.example");
  const envPath = path.join(projectPath, ".env");

  if (!(await exists(envExamplePath))) {
    return;
  }

  if (await exists(envPath)) {
    await migrateFrontendEnv(projectPath, envPath);
    console.log(`Keeping existing ${path.relative(root, envPath)}`);
    return;
  }

  await copyFile(envExamplePath, envPath);
  await migrateFrontendEnv(projectPath, envPath);
  console.log(`Created ${path.relative(root, envPath)}`);
}

async function migrateFrontendEnv(projectPath, envPath) {
  if (path.basename(projectPath) !== "frontend") {
    return;
  }

  const content = await readFile(envPath, "utf8");
  const nextContent = content.replace(
    /^VITE_API_BASE_URL=\/api\s*$/m,
    "VITE_API_BASE_URL=http://localhost:3001/api"
  );

  if (nextContent !== content) {
    await writeFile(envPath, nextContent, "utf8");
    console.log("Updated frontend API base URL for local development");
  }
}

async function ensureDependencies(projectName) {
  const projectPath = path.join(root, projectName);
  const nodeModulesPath = path.join(projectPath, "node_modules");

  if (!forceInstall && (await exists(nodeModulesPath))) {
    console.log(`Skipping ${projectName} npm install; node_modules already exists`);
    return;
  }

  console.log(`Installing ${projectName} dependencies`);
  await run(npmCommand, ["install"], projectPath);
}

async function setup() {
  for (const projectName of ["backend", "frontend"]) {
    const projectPath = path.join(root, projectName);
    await ensureDependencies(projectName);
    await ensureEnvFile(projectPath);
  }
}

setup().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
