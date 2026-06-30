import { describe, expect, it } from "vitest";
import { groupDaysIntoColumns } from "./weekLayout";

describe("groupDaysIntoColumns", () => {
  const days = [1, 2, 3, 4, 5, 6];

  it("uses three day boxes per column when both columns fit", () => {
    expect(groupDaysIntoColumns(days, 332, () => 100)).toEqual([
      [1, 2, 3],
      [4, 5, 6]
    ]);
  });

  it("uses two day boxes per column when a third box does not fit", () => {
    expect(groupDaysIntoColumns(days, 250, () => 100)).toEqual([
      [1, 2],
      [3, 4],
      [5, 6]
    ]);
  });

  it("allows a day box to stand alone when the next box does not fit", () => {
    const heights: Record<number, number> = { 1: 300, 2: 100, 3: 100 };

    expect(groupDaysIntoColumns([1, 2, 3], 216, (day) => heights[day])).toEqual([
      [1],
      [2, 3]
    ]);
  });

  it("keeps two boxes together instead of leaving an avoidable remainder", () => {
    expect(groupDaysIntoColumns([1, 2, 3, 4], 332, () => 100)).toEqual([
      [1, 2],
      [3, 4]
    ]);
  });
});
