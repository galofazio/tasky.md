export type RecurrenceType = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type WeekdayToken = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

export type RecurrenceFormValue = {
  type: RecurrenceType;
  interval: number;
  weekdays: WeekdayToken[];
};

const validTypes = new Set<Exclude<RecurrenceType, "none">>(["daily", "weekly", "monthly", "yearly"]);
const weekdayOrder: WeekdayToken[] = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const weekdaySet = new Set<WeekdayToken>(weekdayOrder);
const recurrencePattern = /^(daily|weekly|monthly|yearly)\(([^)]+)\)$/;

function parsePositiveInteger(value: string): number | null {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function normalizeWeekdays(weekdays: string[]): WeekdayToken[] {
  const uniqueWeekdays = Array.from(new Set(weekdays.map((weekday) => weekday.trim()).filter(Boolean)));
  const validWeekdays = uniqueWeekdays.filter((weekday): weekday is WeekdayToken => weekdaySet.has(weekday as WeekdayToken));
  return weekdayOrder.filter((weekday) => validWeekdays.includes(weekday));
}

export function parseRecurrenceString(value?: string): RecurrenceFormValue {
  const trimmedValue = value?.trim();
  if (!trimmedValue) {
    return { type: "none", interval: 1, weekdays: [] };
  }

  const match = trimmedValue.match(recurrencePattern);
  if (!match) {
    return { type: "none", interval: 1, weekdays: [] };
  }

  const parsedType = match[1] as Exclude<RecurrenceType, "none">;
  if (!validTypes.has(parsedType)) {
    return { type: "none", interval: 1, weekdays: [] };
  }

  const parts = match[2].split(",").map((part) => part.trim());
  const interval = parsePositiveInteger(parts[0]);

  if (!interval) {
    return { type: "none", interval: 1, weekdays: [] };
  }

  if (parsedType !== "weekly") {
    return { type: parsedType, interval, weekdays: [] };
  }

  const weekdays = normalizeWeekdays(parts.slice(1));
  return { type: parsedType, interval, weekdays };
}

export function buildRecurrenceString(value: RecurrenceFormValue): string | undefined {
  if (value.type === "none") {
    return undefined;
  }

  const interval = Number.isInteger(value.interval) && value.interval > 0 ? value.interval : 1;

  if (value.type !== "weekly") {
    return `${value.type}(${interval})`;
  }

  const weekdays = normalizeWeekdays(value.weekdays);
  if (!weekdays.length) {
    return `weekly(${interval})`;
  }

  return `weekly(${interval},${weekdays.join(",")})`;
}

export function formatRecurrenceLabel(value?: string): string {
  const parsed = parseRecurrenceString(value);
  if (parsed.type === "none") {
    return "No repeat";
  }

  if (parsed.type === "daily") {
    return parsed.interval === 1 ? "Every day" : `Every ${parsed.interval} days`;
  }

  if (parsed.type === "weekly") {
    if (parsed.weekdays.length > 1) {
      return "Custom repeat";
    }
    return parsed.interval === 1 ? "Every week" : `Every ${parsed.interval} weeks`;
  }

  if (parsed.type === "monthly") {
    return parsed.interval === 1 ? "Every month" : `Every ${parsed.interval} months`;
  }

  return parsed.interval === 1 ? "Every year" : `Every ${parsed.interval} years`;
}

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

function addDays(date: Date, days: number): Date {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function getMondayIndexFromDate(date: Date): number {
  return (date.getDay() + 6) % 7;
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

export function calculateNextOccurrenceDate(currentDateString: string, recurrenceString?: string): string | undefined {
  const currentDate = parseDateString(currentDateString);
  const rule = parseRecurrenceString(recurrenceString);

  if (!currentDate || rule.type === "none") {
    return undefined;
  }

  if (rule.type === "daily") {
    return formatDateString(addDays(currentDate, rule.interval));
  }

  if (rule.type === "weekly" && !rule.weekdays.length) {
    return formatDateString(addDays(currentDate, rule.interval * 7));
  }

  if (rule.type === "weekly") {
    const weekdayIndexes = rule.weekdays.map((weekday) => weekdayOrder.indexOf(weekday));
    const currentWeekdayIndex = getMondayIndexFromDate(currentDate);
    const nextWeekdayInCurrentWeek = weekdayIndexes.find((index) => index > currentWeekdayIndex);

    if (typeof nextWeekdayInCurrentWeek === "number") {
      return formatDateString(addDays(currentDate, nextWeekdayInCurrentWeek - currentWeekdayIndex));
    }

    const firstWeekdayIndex = weekdayIndexes[0] ?? currentWeekdayIndex;
    const deltaDays = rule.interval * 7 + (firstWeekdayIndex - currentWeekdayIndex);
    return formatDateString(addDays(currentDate, deltaDays));
  }

  if (rule.type === "monthly") {
    return formatDateString(addMonthsClamped(currentDate, rule.interval));
  }

  return formatDateString(addYearsClamped(currentDate, rule.interval));
}
