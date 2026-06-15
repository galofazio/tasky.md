import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";

describe("application routes", () => {
  it("mounts tasks and settings routers", () => {
    const givenMountedPaths = givenMountedPathsFromApplication();

    const whenCheckingMountedPaths = whenNormalizingMountedPaths(givenMountedPaths);

    thenMountedPathsContainExpectedRouters(whenCheckingMountedPaths);
  });
});

function givenMountedPathsFromApplication(): string[] {
  return createApp()._router.stack.map((layer: { regexp?: RegExp }) => layer.regexp?.toString() ?? "");
}

function whenNormalizingMountedPaths(paths: string[]): string[] {
  return paths.map((path) => path.toLowerCase());
}

function thenMountedPathsContainExpectedRouters(paths: string[]): void {
  expect(paths.some((path) => path.includes("tasks"))).toBe(true);
  expect(paths.some((path) => path.includes("settings"))).toBe(true);
  expect(paths.some((path) => path.includes("assistant"))).toBe(true);
}
