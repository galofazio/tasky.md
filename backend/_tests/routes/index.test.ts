import { describe, expect, it } from "vitest";
import { apiRouter } from "../../src/routes/index.js";

describe("routes index", () => {
  it("mounts tasks and settings routers", () => {
    const givenMountedPaths = givenMountedPathsFromApiRouter();

    const whenCheckingMountedPaths = whenNormalizingMountedPaths(givenMountedPaths);

    thenMountedPathsContainExpectedRouters(whenCheckingMountedPaths);
  });
});

function givenMountedPathsFromApiRouter(): string[] {
  return apiRouter.stack.map((layer) => layer.regexp?.toString() ?? "");
}

function whenNormalizingMountedPaths(paths: string[]): string[] {
  return paths.map((path) => path.toLowerCase());
}

function thenMountedPathsContainExpectedRouters(paths: string[]): void {
  expect(paths.some((path) => path.includes("tasks"))).toBe(true);
  expect(paths.some((path) => path.includes("settings"))).toBe(true);
  expect(paths.some((path) => path.includes("assistant"))).toBe(true);
}
