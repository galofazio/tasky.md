import { describe, expectTypeOf, it } from "vitest";
import type { TagSetting } from "../../../src/modules/settings/tag-setting.type.js";

describe("tag-setting type", () => {
  it("describes title and hex", () => {
    const givenTag = givenTagSetting();

    const whenTagIsAssigned = whenAssigningTag(givenTag);

    thenTagMatchesType(whenTagIsAssigned);
  });
});

function givenTagSetting(): TagSetting {
  return { title: "work", hex: "#B8D8BA" };
}

function whenAssigningTag(tag: TagSetting): TagSetting {
  return tag;
}

function thenTagMatchesType(tag: TagSetting): void {
  expectTypeOf(tag).toMatchTypeOf<TagSetting>();
}
