import { describe, expectTypeOf, it } from "vitest";
import type { Settings } from "../../../src/modules/settings/settings.type.js";

describe("settings type", () => {
  it("contains vault, mode, assistant and tags", () => {
    const givenSettings = givenSettingsValue();

    const whenSettingsAreAssigned = whenAssigningSettings(givenSettings);

    thenSettingsMatchType(whenSettingsAreAssigned);
  });
});

function givenSettingsValue(): Settings {
  return {
    vaultPath: "vault",
    colorMode: "light",
    accentColor: "#8844CC",
    assistant: { provider: "lmstudio", model: "qwen3-coder-30b", apiKey: "lm-studio" },
    tags: []
  };
}

function whenAssigningSettings(settings: Settings): Settings {
  return settings;
}

function thenSettingsMatchType(settings: Settings): void {
  expectTypeOf(settings).toMatchTypeOf<Settings>();
}
