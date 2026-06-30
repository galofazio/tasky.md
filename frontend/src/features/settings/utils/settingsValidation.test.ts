import { describe, expect, it } from "vitest";
import { parseSettingsForm } from "./settingsValidation";

describe("settings form validation", () => {
  it("rejects whitespace-only vault paths", () => {
    expect(parseSettingsForm("   ", "light", "#2C7659", "", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
  });

  it("rejects malformed tag lines and colors", () => {
    expect(parseSettingsForm("C:/vault", "light", "#2C7659", "Work", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
    expect(parseSettingsForm("C:/vault", "light", "#2C7659", "Work | blue", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
  });

  it("rejects empty assistant models", () => {
    expect(parseSettingsForm("C:/vault", "light", "#2C7659", "", "openai", "   ", "test-key")).toMatchObject({ settings: null });
  });

  it("rejects malformed accent colors", () => {
    expect(parseSettingsForm("C:/vault", "light", "green", "", "openai", "gpt-4o-mini", "test-key")).toEqual({
      settings: null,
      error: "Accent color must use #RGB or #RRGGBB"
    });
  });

  it("normalizes valid settings", () => {
    expect(parseSettingsForm("  C:/vault  ", "dark", " #8844CC ", " Work | #AABBCC ", "openai", " gpt-4o-mini ", " test-key ")).toEqual({
      settings: {
        vaultPath: "C:/vault",
        colorMode: "dark",
        accentColor: "#8844CC",
        assistant: {
          provider: "openai",
          model: "gpt-4o-mini",
          apiKey: "test-key"
        },
        tags: [{ title: "Work", hex: "#AABBCC" }]
      },
      error: null
    });
  });
});
