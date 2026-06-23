import { useCallback, useMemo, useState } from "react";

const initialMonthDate = new Date();

function buildMonthDates(year: number, month: number): string[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    return `${year}-${String(month).padStart(2, "0")}-${day}`;
  });
}

export function useMonthNavigation() {
  const [currentYear, setCurrentYear] = useState(initialMonthDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initialMonthDate.getMonth() + 1);
  const monthDates = useMemo(() => buildMonthDates(currentYear, currentMonth), [currentMonth, currentYear]);

  const moveMonth = useCallback(
    (offset: number) => {
      const nextDate = new Date(currentYear, currentMonth - 1 + offset, 1);
      setCurrentYear(nextDate.getFullYear());
      setCurrentMonth(nextDate.getMonth() + 1);
    },
    [currentMonth, currentYear]
  );

  return {
    currentYear,
    currentMonth,
    monthDates,
    handlePreviousMonth: () => moveMonth(-1),
    handleNextMonth: () => moveMonth(1)
  };
}
