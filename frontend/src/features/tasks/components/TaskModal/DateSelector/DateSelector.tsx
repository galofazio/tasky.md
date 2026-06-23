import { useMemo, useState } from "react";

type DateSelectorProps = {
  value: string;
  onChange: (nextDate: string) => void;
};

const weekdayLabels = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function parseDateString(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateLabel(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "long",
    day: "numeric"
  });
}

function buildCalendarDays(year: number, month: number): Array<Date | null> {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const dayNumber = index - startOffset + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) {
      return null;
    }
    return new Date(year, month, dayNumber);
  });
}

export function DateSelector({ value, onChange }: DateSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedDate = useMemo(() => parseDateString(value), [value]);
  const [viewDate, setViewDate] = useState<Date>(selectedDate);

  const monthLabel = viewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const calendarDays = useMemo(
    () => buildCalendarDays(viewDate.getFullYear(), viewDate.getMonth()),
    [viewDate]
  );

  function openSelector(): void {
    setViewDate(selectedDate);
    setIsOpen(true);
  }

  function closeSelector(): void {
    setIsOpen(false);
  }

  function moveMonth(offset: number): void {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function selectDate(nextDate: Date): void {
    onChange(formatDateString(nextDate));
    closeSelector();
  }

  return (
    <div className="task-date-selector" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        className="task-custom-selector-trigger"
        onClick={() => (isOpen ? closeSelector() : openSelector())}
      >
        <span className="task-custom-selector-icon">{"\u{1F4C5}"}</span>
        <span>{formatDateLabel(value)}</span>
      </button>
      {isOpen ? (
        <div className="task-custom-selector-popover task-date-popover">
          <div className="task-date-nav">
            <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month">
              {"\u2039"}
            </button>
            <span>{monthLabel}</span>
            <button type="button" onClick={() => moveMonth(1)} aria-label="Next month">
              {"\u203A"}
            </button>
          </div>
          <div className="task-date-weekdays">
            {weekdayLabels.map((weekday) => (
              <span key={weekday}>{weekday}</span>
            ))}
          </div>
          <div className="task-date-grid">
            {calendarDays.map((day, index) => {
              if (!day) {
                return <span key={`empty-${index}`} className="task-date-empty-cell" />;
              }

              const dayValue = formatDateString(day);
              const isSelected = dayValue === value;

              return (
                <button
                  key={dayValue}
                  type="button"
                  className={`task-date-cell ${isSelected ? "is-selected" : ""}`}
                  onClick={() => selectDate(day)}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
