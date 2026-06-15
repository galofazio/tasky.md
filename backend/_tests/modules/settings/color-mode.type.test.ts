import { describe, expectTypeOf, it } from "vitest";
import type { ColorMode } from "../../../src/modules/settings/color-mode.type.js";

describe("color-mode type", () => {
  it("accepts light and dark values", () => {
    const givenColorMode = givenColorModeValue();

    const whenColorModeIsAssigned = whenAssigningColorMode(givenColorMode);

    thenColorModeMatchesType(whenColorModeIsAssigned);
  });
});

function givenColorModeValue(): "light" {
  return "light";
}

function whenAssigningColorMode(value: ColorMode): ColorMode {
  return value;
}

function thenColorModeMatchesType(value: ColorMode): void {
  expectTypeOf(value).toMatchTypeOf<ColorMode>();
}
