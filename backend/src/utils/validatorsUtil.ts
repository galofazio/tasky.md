import { z } from "zod";
import { parseRecurrenceString } from "./recurrenceUtil.js";

function isValidRecurrence(value: string): boolean {
  return parseRecurrenceString(value) !== null;
}

export const taskInputSchema = z.object({
  date: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(["pending", "inprogress", "completed"]).optional(),
  order: z.number().int().min(1).optional(),
  time: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  recurrence: z.string().min(1).refine(isValidRecurrence, "Invalid recurrence format").optional(),
  location: z.string().min(1).optional(),
  tag: z.string().min(1).optional(),
  notePath: z.string().min(1).optional()
});

export const settingsSchema = z.object({
  vaultPath: z.string().min(1),
  colorMode: z.enum(["light", "dark"]),
  tags: z.array(
    z.object({
      title: z.string().min(1),
      hex: z.string().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/)
    })
  )
});
