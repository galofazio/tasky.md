import { describe, expect, it, vi } from "vitest";

describe("backend index", () => {
  it("bootstraps express app with api router", async () => {
    const givenBootContext = givenIndexBootContext();

    await whenImportingIndexWithMocks(givenBootContext);

    thenBootstrapCalledExpectedPieces(givenBootContext);
  });
});

function givenIndexBootContext() {
  const givenEnsureDefaultSettings = vi.fn().mockResolvedValue(undefined);
  const givenGetSettingsFilePath = vi.fn().mockReturnValue("/tmp/settings.md");

  const givenApp = {
    use: vi.fn(),
    get: vi.fn(),
    listen: vi.fn((_port: number, callback: () => void) => {
      callback();
    })
  };

  const givenExpressJson = vi.fn(() => "json-middleware");
  const givenCors = vi.fn(() => "cors-middleware");

  return {
    givenEnsureDefaultSettings,
    givenGetSettingsFilePath,
    givenApp,
    givenExpressJson,
    givenCors
  };
}

async function whenImportingIndexWithMocks(context: ReturnType<typeof givenIndexBootContext>): Promise<void> {
  vi.resetModules();

  vi.doMock("../src/services/settings.service.js", () => ({
    ensureDefaultSettings: context.givenEnsureDefaultSettings,
    getSettingsFilePath: context.givenGetSettingsFilePath
  }));

  vi.doMock("../src/routes/index.js", () => ({
    apiRouter: "api-router"
  }));

  vi.doMock("cors", () => ({
    default: context.givenCors
  }));

  vi.doMock("express", () => {
    const givenExpressFactory = Object.assign(vi.fn(() => context.givenApp), {
      json: context.givenExpressJson
    });

    return {
      default: givenExpressFactory
    };
  });

  await import("../src/index.ts");
}

function thenBootstrapCalledExpectedPieces(context: ReturnType<typeof givenIndexBootContext>): void {
  expect(context.givenEnsureDefaultSettings).toHaveBeenCalledTimes(1);
  expect(context.givenApp.use).toHaveBeenCalledWith("/api", "api-router");
  expect(context.givenApp.listen).toHaveBeenCalledTimes(1);
}
