import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const modulesRoot = path.resolve(process.cwd(), "src/modules");
const moduleNames = new Set(["tasks", "settings", "assistant"]);
const frontendFeaturesRoot = path.resolve(process.cwd(), "../frontend/src/features");
const frontendSharedRoot = path.resolve(process.cwd(), "../frontend/src/shared");
const importPattern = /(?:from\s+|import\s*\()\s*["']([^"']+)["']/g;

async function collectTypeScriptFiles(directoryPath: string): Promise<string[]> {
  const entries = await readdir(directoryPath, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        return collectTypeScriptFiles(entryPath);
      }
      return entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) ? [entryPath] : [];
    })
  );
  return nestedFiles.flat();
}

function getImportedModule(sourceModule: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) {
    return null;
  }

  const sourceDirectory = path.join(modulesRoot, sourceModule);
  const resolvedImport = path.resolve(sourceDirectory, specifier);
  const relativeToModules = path.relative(modulesRoot, resolvedImport);
  const targetModule = relativeToModules.split(path.sep)[0];
  return moduleNames.has(targetModule) ? targetModule : null;
}

function collectImportSpecifiers(content: string): string[] {
  return Array.from(content.matchAll(importPattern), (match) => match[1]);
}

async function buildModuleGraph(): Promise<Map<string, Set<string>>> {
  const graph = new Map<string, Set<string>>();

  for (const moduleName of moduleNames) {
    const dependencies = new Set<string>();
    const files = await collectTypeScriptFiles(path.join(modulesRoot, moduleName));
    for (const filePath of files) {
      const content = await readFile(filePath, "utf8");
      for (const specifier of collectImportSpecifiers(content)) {
        const importedModule = getImportedModule(moduleName, specifier);
        if (importedModule && importedModule !== moduleName) {
          dependencies.add(importedModule);
        }
      }
    }
    graph.set(moduleName, dependencies);
  }

  return graph;
}

function hasCycle(graph: Map<string, Set<string>>): boolean {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function visit(moduleName: string): boolean {
    if (visiting.has(moduleName)) {
      return true;
    }
    if (visited.has(moduleName)) {
      return false;
    }

    visiting.add(moduleName);
    for (const dependency of graph.get(moduleName) ?? []) {
      if (visit(dependency)) {
        return true;
      }
    }
    visiting.delete(moduleName);
    visited.add(moduleName);
    return false;
  }

  return Array.from(graph.keys()).some(visit);
}

describe("backend module boundaries", () => {
  it("does not allow repositories to import services", async () => {
    const files = await collectTypeScriptFiles(modulesRoot);
    const repositoryImports = await Promise.all(
      files
        .filter((filePath) => filePath.endsWith(".repository.ts"))
        .map(async (filePath) => ({
          filePath,
          imports: collectImportSpecifiers(await readFile(filePath, "utf8"))
        }))
    );

    expect(repositoryImports.flatMap(({ imports }) => imports).filter((specifier) => specifier.includes("service"))).toEqual([]);
  });

  it("allows cross-module imports only through public index files", async () => {
    const violations: string[] = [];

    for (const sourceModule of moduleNames) {
      const files = await collectTypeScriptFiles(path.join(modulesRoot, sourceModule));
      for (const filePath of files) {
        const content = await readFile(filePath, "utf8");
        for (const specifier of collectImportSpecifiers(content)) {
          const importedModule = getImportedModule(sourceModule, specifier);
          if (importedModule && importedModule !== sourceModule && !specifier.endsWith("/index.js")) {
            violations.push(`${path.relative(modulesRoot, filePath)} -> ${specifier}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("has an acyclic module dependency graph", async () => {
    expect(hasCycle(await buildModuleGraph())).toBe(false);
  });
});

describe("frontend feature boundaries", () => {
  it("allows cross-feature imports only through the target public index", async () => {
    const violations: string[] = [];

    for (const sourceFeature of moduleNames) {
      const featureRoot = path.join(frontendFeaturesRoot, sourceFeature);
      const files = await collectTypeScriptFiles(featureRoot);
      for (const filePath of files) {
        const content = await readFile(filePath, "utf8");
        for (const specifier of collectImportSpecifiers(content)) {
          if (!specifier.startsWith(".")) {
            continue;
          }

          const resolvedImport = path.resolve(path.dirname(filePath), specifier);
          const relativeToFeatures = path.relative(frontendFeaturesRoot, resolvedImport);
          const targetFeature = relativeToFeatures.split(path.sep)[0];
          if (!moduleNames.has(targetFeature) || targetFeature === sourceFeature) {
            continue;
          }

          const targetRoot = path.join(frontendFeaturesRoot, targetFeature);
          const isPublicImport =
            resolvedImport === targetRoot ||
            resolvedImport === path.join(targetRoot, "index") ||
            resolvedImport === path.join(targetRoot, "index.ts");
          if (!isPublicImport) {
            violations.push(`${path.relative(frontendFeaturesRoot, filePath)} -> ${specifier}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("keeps shared frontend code independent from features", async () => {
    const violations: string[] = [];
    const files = await collectTypeScriptFiles(frontendSharedRoot);

    for (const filePath of files) {
      const content = await readFile(filePath, "utf8");
      for (const specifier of collectImportSpecifiers(content)) {
        if (!specifier.startsWith(".")) {
          continue;
        }

        const resolvedImport = path.resolve(path.dirname(filePath), specifier);
        const relativeToFeatures = path.relative(frontendFeaturesRoot, resolvedImport);
        if (!relativeToFeatures.startsWith("..") && !path.isAbsolute(relativeToFeatures)) {
          violations.push(`${path.relative(frontendSharedRoot, filePath)} -> ${specifier}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
