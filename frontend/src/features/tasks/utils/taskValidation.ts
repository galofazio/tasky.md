import type { TaskInput } from "../types/task.types";
import { parseRecurrenceString } from "./recurrence";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidTaskDate(value: string): boolean {
  const match = value.match(DATE_PATTERN);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isValidTaskTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function validateTaskInput(input: TaskInput): string | null {
  if (!input.title.trim()) {
    return "Task title is required";
  }
  if (!isValidTaskDate(input.date)) {
    return "Enter a valid date in YYYY-MM-DD format";
  }
  if (input.time !== undefined && !isValidTaskTime(input.time.trim())) {
    return "Enter a valid time in 24-hour HH:mm format";
  }
  if (input.recurrence !== undefined && parseRecurrenceString(input.recurrence.trim()).type === "none") {
    return "Enter a valid recurrence";
  }
  return null;
}

