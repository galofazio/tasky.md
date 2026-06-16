import { describe, expect, it } from "vitest";
import { parseSettingsForm } from "./settingsValidation";

describe("settings form validation", () => {
  it("rejects whitespace-only vault paths", () => {
    expect(parseSettingsForm("   ", "light", "")).toMatchObject({ settings: null });
  });

  it("rejects malformed tag lines and colors", () => {
    expect(parseSettingsForm("C:/vault", "light", "Work")).toMatchObject({ settings: null });
    expect(parseSettingsForm("C:/vault", "light", "Work | blue")).toMatchObject({ settings: null });
  });

  it("normalizes valid settings", () => {
    expect(parseSettingsForm("  C:/vault  ", "dark", " Work | #AABBCC ")).toEqual({
      settings: {
        vaultPath: "C:/vault",
        colorMode: "dark",
        tags: [{ title: "Work", hex: "#AABBCC" }]
      },
      error: null
    });
  });
});
