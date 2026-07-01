import { describe, expect, it } from "vitest";
import { findActiveTagToken, getMatchingTags, prepareInlineTask } from "./inlineCreate";

const tags = [
  { title: "Work", hex: "#ffffff" },
  { title: "Personal", hex: "#000000" }
];

describe("inline task creation", () => {
  it("opens tag completion for a trailing hash token", () => {
    expect(findActiveTagToken("Write report #wor")).toEqual({ start: 13, query: "wor" });
    expect(getMatchingTags(tags, "wor")).toEqual([tags[0]]);
  });

  it("removes a completed configured tag from the submitted title", () => {
    expect(prepareInlineTask("Write report #work", "high", tags)).toEqual({
      title: "Write report",
      priority: "high",
      tag: "Work"
    });
  });

  it("keeps an unknown hash token in the title", () => {
    expect(prepareInlineTask("Write report #unknown", "medium", tags)).toEqual({
      title: "Write report #unknown",
      priority: "medium"
    });
  });

  it("removes a selected tag when more title text follows it", () => {
    expect(prepareInlineTask("Write #Work follow-up notes", "medium", tags)).toEqual({
      title: "Write follow-up notes",
      priority: "medium",
      tag: "Work"
    });
  });

  it("assigns the first of two different tags and leaves the second in the title", () => {
    expect(prepareInlineTask("Plan #Work then #Personal", "medium", tags)).toEqual({
      title: "Plan then #Personal",
      priority: "medium",
      tag: "Work"
    });
  });

  it("assigns the first of two equal tags and leaves the duplicate in the title", () => {
    expect(prepareInlineTask("Plan #Work then #work", "medium", tags)).toEqual({
      title: "Plan then #work",
      priority: "medium",
      tag: "Work"
    });
  });
});
