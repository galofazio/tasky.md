import { describe, expect, it } from "vitest";
import { hexToHsl, hslToHex, normalizeHexColor } from "./tagColor";

describe("tag color utilities", () => {
  it("normalizes short and long hex colors", () => {
    expect(normalizeHexColor(" #abc ")).toBe("#AABBCC");
    expect(normalizeHexColor("#b8d8ba")).toBe("#B8D8BA");
    expect(normalizeHexColor("green")).toBeNull();
  });

  it("round-trips representative colors through HSL", () => {
    for (const color of ["#B8D8BA", "#F4C7AB", "#C7D3F4", "#F2D388", "#2F8F69"]) {
      expect(hslToHex(hexToHsl(color))).toBe(color);
    }
  });
});
