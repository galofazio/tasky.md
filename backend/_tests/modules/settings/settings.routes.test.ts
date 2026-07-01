import type { RequestHandler } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/modules/settings/settings.service.js", () => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn()
}));

import { getSettings, updateSettings } from "../../../src/modules/settings/settings.service.js";
import { settingsRouter } from "../../../src/modules/settings/settings.routes.js";

describe("settings routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns settings on GET /", async () => {
    const givenSettings = givenSettingsPayload();
    vi.mocked(getSettings).mockResolvedValue(givenSettings);
    const givenHandler = givenRouteHandler(settingsRouter, "/", "get");
    const givenContext = givenExpressContext();

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenResponseJsonWasCalledWith(givenContext.response.json, givenSettings);
  });

  it("updates settings on PUT /", async () => {
    const givenSettings = givenSettingsPayload();
    vi.mocked(updateSettings).mockResolvedValue(givenSettings);
    const givenHandler = givenRouteHandler(settingsRouter, "/", "put");
    const givenContext = givenExpressContext({ body: givenSettings });

    await whenCallingRouteHandler(givenHandler, givenContext);

    thenUpdateSettingsWasCalledWithBody(givenContext.request.body);
  });
});

function givenSettingsPayload() {
  return {
    vaultPath: "vault",
    colorMode: "light" as const,
    accentColor: "#8844CC",
    assistant: { provider: "lmstudio" as const, model: "qwen3-coder-30b", apiKey: "lm-studio" },
    tags: []
  };
}

function givenRouteHandler(router: typeof settingsRouter, path: string, method: "get" | "put"): RequestHandler {
  const layer = router.stack.find((stackLayer) => stackLayer.route?.path === path && stackLayer.route?.methods?.[method]);
  return layer?.route?.stack?.[0]?.handle;
}

function givenExpressContext(overrides?: { body?: unknown }) {
  const request = { body: overrides?.body } as unknown as Parameters<RequestHandler>[0];
  const response = {
    json: vi.fn()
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

function thenResponseJsonWasCalledWith(jsonSpy: ReturnType<typeof vi.fn>, payload: unknown): void {
  expect(jsonSpy).toHaveBeenCalledWith(payload);
}

function thenUpdateSettingsWasCalledWithBody(body: unknown): void {
  expect(updateSettings).toHaveBeenCalledWith(body);
}
