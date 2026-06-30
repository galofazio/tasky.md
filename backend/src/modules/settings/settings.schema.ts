import { z } from "zod";

export const settingsSchema = z.object({
  vaultPath: z.string().trim().min(1),
  colorMode: z.enum(["light", "dark"]),
  accentColor: z.string().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/),
  assistant: z.object({
    provider: z.enum(["lmstudio", "openai", "anthropic"]),
    model: z.string().trim().min(1),
    apiKey: z.string()
  }),
  tags: z.array(
    z.object({
      title: z.string().trim().min(1),
      hex: z.string().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/)
    })
  )
});
