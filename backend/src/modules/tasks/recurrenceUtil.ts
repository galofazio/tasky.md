export type WeekdayToken = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

type RecurrenceType = "daily" | "weekly" | "monthly" | "yearly";

export type RecurrenceRule = {
  type: RecurrenceType;
  interval: number;
  weekdays?: WeekdayToken[];
};

const weekdayOrder: WeekdayToken[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const weekdaySet = new Set(weekdayOrder);
const recurrencePattern = /^(daily|weekly|monthly|yearly)\(([^)]+)\)$/;

function parseDateString(dateString: string): Date | null {
  const [yearText, monthText, dayText] = dateString.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  const parsedDate = new Date(year, month - 1, day);
  const isValidDate =
    parsedDate.getFullYear() === year && parsedDate.getMonth() === month - 1 && parsedDate.getDate() === day;

  return isValidDate ? parsedDate : null;
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeWeekdays(tokens: string[]): WeekdayToken[] | null {
  const uniqueWeekdays = Array.from(new Set(tokens.map((token) => token.trim()).filter(Boolean)));
  const areAllWeekdaysValid = uniqueWeekdays.every((token) => weekdaySet.has(token as WeekdayToken));

  if (!areAllWeekdaysValid) {
    return null;
  }

  return weekdayOrder.filter((weekday) => uniqueWeekdays.includes(weekday));
}

function parseInterval(value: string): number | null {
  const parsedInterval = Number(value);
  if (!Number.isInteger(parsedInterval) || parsedInterval <= 0) {
    return null;
  }

  return parsedInterval;
}

export function parseRecurrenceString(value?: string): RecurrenceRule | null {
  const trimmedValue = value?.trim();
  if (!trimmedValue) {
    return null;
  }

  const match = trimmedValue.match(recurrencePattern);
  if (!match) {
    return null;
  }

  const type = match[1] as RecurrenceType;
  const parts = match[2].split(",").map((part) => part.trim());
  const interval = parseInterval(parts[0]);

  if (!interval) {
    return null;
  }

  if (type !== "weekly" && parts.length > 1) {
    return null;
  }

  if (type === "weekly" && parts.length > 1) {
    const weekdays = normalizeWeekdays(parts.slice(1));
    if (!weekdays || !weekdays.length) {
      return null;
    }

    return { type, interval, weekdays };
  }

  return { type, interval };
}

function getMondayIndexFromDate(date: Date): number {
  return (date.getDay() + 6) % 7;
}

function addDays(date: Date, days: number): Date {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function addMonthsClamped(date: Date, months: number): Date {
  const sourceDay = date.getDate();
  const sourceYear = date.getFullYear();
  const sourceMonth = date.getMonth();
  const targetMonthStart = new Date(sourceYear, sourceMonth + months, 1);
  const lastDayOfTargetMonth = new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth() + 1, 0).getDate();
  const targetDay = Math.min(sourceDay, lastDayOfTargetMonth);

  return new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth(), targetDay);
}

function addYearsClamped(date: Date, years: number): Date {
  const sourceDay = date.getDate();
  const sourceMonth = date.getMonth();
  const targetYear = date.getFullYear() + years;
  const lastDayOfTargetMonth = new Date(targetYear, sourceMonth + 1, 0).getDate();
  const targetDay = Math.min(sourceDay, lastDayOfTargetMonth);

  return new Date(targetYear, sourceMonth, targetDay);
}

function getNextWeeklyDateWithSelectedWeekdays(date: Date, rule: RecurrenceRule): Date {
  const weekdays = rule.weekdays ?? [];
  const weekdayIndexes = weekdays.map((weekday) => weekdayOrder.indexOf(weekday));
  const currentWeekdayIndex = getMondayIndexFromDate(date);
  const nextWeekdayInCurrentWeek = weekdayIndexes.find((index) => index > currentWeekdayIndex);

  if (typeof nextWeekdayInCurrentWeek === "number") {
    return addDays(date, nextWeekdayInCurrentWeek - currentWeekdayIndex);
  }

  const firstWeekdayIndex = weekdayIndexes[0] ?? currentWeekdayIndex;
  const deltaDays = rule.interval * 7 + (firstWeekdayIndex - currentWeekdayIndex);

  return addDays(date, deltaDays);
}

export function calculateNextOccurrenceDate(currentDateString: string, recurrenceString?: string): string | null {
  const currentDate = parseDateString(currentDateString);
  const rule = parseRecurrenceString(recurrenceString);

  if (!currentDate || !rule) {
    return null;
  }

  if (rule.type === "daily") {
    return formatDateString(addDays(currentDate, rule.interval));
  }

  if (rule.type === "weekly" && (!rule.weekdays || !rule.weekdays.length)) {
    return formatDateString(addDays(currentDate, rule.interval * 7));
  }

  if (rule.type === "weekly") {
    return formatDateString(getNextWeeklyDateWithSelectedWeekdays(currentDate, rule));
  }

  if (rule.type === "monthly") {
    return formatDateString(addMonthsClamped(currentDate, rule.interval));
  }

  return formatDateString(addYearsClamped(currentDate, rule.interval));
}
