function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildCalendarDays(year: number, month: number): Array<{ key: string; date: string; isCurrentMonth: boolean }> {
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const firstVisibleDay = new Date(year, month - 1, 1 - startOffset);

  return Array.from({ length: totalCells }, (_, index) => {
    const visibleDay = new Date(firstVisibleDay);
    visibleDay.setDate(firstVisibleDay.getDate() + index);
    const date = toLocalDateString(visibleDay);
    return { key: date, date, isCurrentMonth: visibleDay.getMonth() === month - 1 };
  });
}
