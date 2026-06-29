import { z } from "zod";
import { parseRecurrenceString } from "./recurrenceUtil.js";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidDate(value: string): boolean {
  const match = value.match(DATE_PATTERN);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

function isValidRecurrence(value: string): boolean {
  return parseRecurrenceString(value) !== null;
}

const requiredTrimmedString = (message: string) => z.string().trim().min(1, message);
const optionalTrimmedString = (message: string) => z.string().trim().min(1, message).optional();

export const taskDateSchema = requiredTrimmedString("Date is required").refine(
  isValidDate,
  "Date must be a valid YYYY-MM-DD date"
);

export const taskTimeSchema = requiredTrimmedString("Time is required").refine(
  isValidTime,
  "Time must use 24-hour HH:mm format"
);

export const taskInputSchema = z.object({
  date: taskDateSchema,
  title: requiredTrimmedString("Title is required"),
  status: z.enum(["pending", "inprogress", "completed"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  order: z.number().int().min(1).optional(),
  time: taskTimeSchema.optional(),
  description: optionalTrimmedString("Description cannot be blank"),
  recurrence: requiredTrimmedString("Recurrence cannot be blank")
    .refine(isValidRecurrence, "Invalid recurrence format")
    .optional(),
  location: optionalTrimmedString("Location cannot be blank"),
  tag: optionalTrimmedString("Tag cannot be blank"),
  notePath: optionalTrimmedString("Note path cannot be blank")
});

export const dayQuerySchema = z.object({
  date: taskDateSchema
});

export const monthQuerySchema = z.object({
  year: z.coerce.number().int().min(1, "Invalid year"),
  month: z.coerce.number().int().min(1, "Invalid month").max(12, "Invalid month")
});

const repeatedQueryValue = (value: unknown): string[] | undefined => {
  if (value === undefined) {
    return undefined;
  }
  return (Array.isArray(value) ? value : [value])
    .flatMap((entry) => String(entry).split(","))
    .map((entry) => entry.trim())
    .filter(Boolean);
};

export const tasksQuerySchema = z
  .object({
    q: z.string().trim().min(1).optional(),
    status: z.preprocess(repeatedQueryValue, z.array(z.enum(["pending", "inprogress", "completed", "archived"])).optional()),
    priority: z.preprocess(repeatedQueryValue, z.array(z.enum(["low", "medium", "high"])).optional()),
    tag: z.preprocess(repeatedQueryValue, z.array(z.string().trim().min(1)).optional()),
    date: taskDateSchema.optional(),
    year: z.coerce.number().int().min(1).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    dateFrom: taskDateSchema.optional(),
    dateTo: taskDateSchema.optional(),
    sort: z.enum(["date", "priority", "status", "tag"]).optional(),
    direction: z.enum(["asc", "desc"]).optional()
  })
  .superRefine((query, context) => {
    const hasAlternativeDateFilter = query.year !== undefined || query.month !== undefined || query.dateFrom || query.dateTo;
    if (query.date && hasAlternativeDateFilter) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "date cannot be combined with year, month, or date ranges" });
    }
    if (query.month !== undefined && query.year === undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "month requires year" });
    }
    if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "dateFrom must be before or equal to dateTo" });
    }
  });
