import { describe, expect, it } from "vitest";
import { parseSettingsForm } from "./settingsValidation";

describe("settings form validation", () => {
  it("rejects whitespace-only vault paths", () => {
    expect(parseSettingsForm("   ", "light", "", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
  });

  it("rejects malformed tag lines and colors", () => {
    expect(parseSettingsForm("C:/vault", "light", "Work", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
    expect(parseSettingsForm("C:/vault", "light", "Work | blue", "lmstudio", "qwen3-coder-30b", "lm-studio")).toMatchObject({
      settings: null
    });
  });

  it("rejects empty assistant models", () => {
    expect(parseSettingsForm("C:/vault", "light", "", "openai", "   ", "test-key")).toMatchObject({ settings: null });
  });

  it("normalizes valid settings", () => {
    expect(parseSettingsForm("  C:/vault  ", "dark", " Work | #AABBCC ", "openai", " gpt-4o-mini ", " test-key ")).toEqual({
      settings: {
        vaultPath: "C:/vault",
        colorMode: "dark",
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
