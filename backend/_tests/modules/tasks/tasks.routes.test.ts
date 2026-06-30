import type { RequestHandler } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/modules/tasks/task.service.js", () => ({
  completeTask: vi.fn(),
  createTask: vi.fn(),
  deleteTask: vi.fn(),
  getAllTasks: vi.fn(),
  getMonthTasks: vi.fn(),
  getOverdueTasks: vi.fn(),
  getTasksForDate: vi.fn(),
  getWeekTasks: vi.fn(),
  reopenTask: vi.fn(),
  updateCompletedTask: vi.fn(),
  updateTask: vi.fn()
}));

import { getAllTasks, getTasksForDate } from "../../../src/modules/tasks/task.service.js";
import { tasksRouter } from "../../../src/modules/tasks/tasks.routes.js";

describe("tasks routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls service with date on GET /day", async () => {
    vi.mocked(getTasksForDate).mockResolvedValue({ date: "2026-03-09", pending: [], completed: [] });
    const givenHandler = givenRouteHandler("/day", "get");
    const givenContext = givenExpressContext({ query: { date: "2026-03-09" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenGetTasksForDateWasCalledWith("2026-03-09");
  });

  it("forwards error for invalid date on GET /day", async () => {
    const givenHandler = givenRouteHandler("/day", "get");
    const givenContext = givenExpressContext({ query: { date: "bad-date" } });

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenNextWasCalledWithError(givenContext.next);
  });

  it("parses combinable filters on GET /", async () => {
    vi.mocked(getAllTasks).mockResolvedValue({ tasks: [], pending: [], completed: [], archived: [], counts: { pending: 0, inprogress: 0, completed: 0, archived: 0 } });
    const context = givenExpressContext({ query: { status: ["pending", "archived"], priority: "high", year: "2026", month: "6" } });
    await whenCallingRouteHandler(givenRouteHandler("/", "get"), context);
    expect(getAllTasks).toHaveBeenCalledWith(expect.objectContaining({ statuses: ["pending", "archived"], priorities: ["high"], year: 2026, month: 6 }));
  });
});

function givenRouteHandler(path: string, method: "get" | "post" | "put" | "delete"): RequestHandler {
  const layer = tasksRouter.stack.find((stackLayer) => stackLayer.route?.path === path && stackLayer.route?.methods?.[method]);
  return layer?.route?.stack?.[0]?.handle;
}

function givenExpressContext(overrides?: { query?: unknown; body?: unknown; params?: unknown }) {
  const request = {
    query: overrides?.query,
    body: overrides?.body,
    params: overrides?.params
  } as unknown as Parameters<RequestHandler>[0];

  const response = {
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
    send: vi.fn()
  } as unknown as Parameters<RequestHandler>[1];

  const next = vi.fn() as Parameters<RequestHandler>[2];

  return { request, response, next };
}

async function whenCallingRouteHandler(
  handler: RequestHandler,
  context: ReturnType<typeof givenExpressContext>
): Promise<void> {
  await handler(context.request, context.response, context.next);
}

function thenGetTasksForDateWasCalledWith(date: string): void {
  expect(getTasksForDate).toHaveBeenCalledWith(date);
}

function thenNextWasCalledWithError(nextSpy: ReturnType<typeof vi.fn>): void {
  const firstCallArgument = nextSpy.mock.calls[0]?.[0];
  expect(firstCallArgument).toBeInstanceOf(Error);
}
