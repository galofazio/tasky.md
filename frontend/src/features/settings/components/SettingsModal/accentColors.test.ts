import { describe, expect, it } from "vitest";
import { accentColorOptions } from "./accentColors";

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

describe("accent color options", () => {
  it("provides ten unique colors with the default green first", () => {
    expect(accentColorOptions).toHaveLength(10);
    expect(accentColorOptions[0]).toEqual({ name: "Green", hex: "#2F8F69" });
    expect(new Set(accentColorOptions.map((option) => option.hex)).size).toBe(10);
    expect(accentColorOptions.map((option) => option.name)).toEqual([
      "Green",
      "Cyan",
      "Blue",
      "Indigo",
      "Purple",
      "Pink",
      "Red",
      "Orange",
      "Yellow",
      "Light green"
    ]);
  });

  it("keeps every preset close to the default green luminance", () => {
    const defaultLuminance = relativeLuminance("#2F8F69");

    for (const option of accentColorOptions) {
      expect(Math.abs(relativeLuminance(option.hex) - defaultLuminance)).toBeLessThan(0.004);
    }
  });
});
