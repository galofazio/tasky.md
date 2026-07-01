export type WeekLayoutMode = "grid" | "column";

export function groupDaysIntoColumns<T>(
  days: T[],
  availableHeight: number,
  estimateHeight: (day: T) => number,
  gap = 16
): T[][] {
  const columns: T[][] = [];
  let currentColumn: T[] = [];
  let currentHeight = 0;

  days.forEach((day, index) => {
    const dayHeight = estimateHeight(day);
    const nextHeight = currentHeight + (currentColumn.length ? gap : 0) + dayHeight;
    const wouldExceedHeight = currentColumn.length > 0 && nextHeight > availableHeight;
    const wouldExceedMaxCount = currentColumn.length >= 3;
    const wouldLeaveOneDay = currentColumn.length === 2 && days.length - index === 2;

    if (wouldExceedHeight || wouldExceedMaxCount || wouldLeaveOneDay) {
      columns.push(currentColumn);
      currentColumn = [];
      currentHeight = 0;
    }

    currentColumn.push(day);
    currentHeight += (currentColumn.length > 1 ? gap : 0) + dayHeight;
  });

  if (currentColumn.length) {
    columns.push(currentColumn);
  }

  return columns;
}

export function layoutDaysIntoColumns<T>(
  days: T[],
  mode: WeekLayoutMode,
  availableHeight: number,
  estimateHeight: (day: T) => number,
  gap = 16
): T[][] {
  if (mode === "column") {
    return days.map((day) => [day]);
  }

  return groupDaysIntoColumns(days, availableHeight, estimateHeight, gap);
}
