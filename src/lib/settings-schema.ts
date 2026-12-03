import { z } from "zod";

/** Validation rules for the Brand & settings form (used on the server). */
export const settingsSchema = z
  .object({
    company_name: z.string().trim().max(200).optional(),
    niche: z.string().trim().min(2, "Describe your niche (e.g. “B2B marketing”).").max(200),
    seed_keywords: z
      .string()
      .max(2000)
      .transform((v) =>
        Array.from(
          new Set(
            v
              .split(/[\n,]/)
              .map((k) => k.trim())
              .filter(Boolean),
          ),
        ),
      )
      .pipe(z.array(z.string().max(100)).min(1, "Add at least one seed keyword.").max(30, "Max 30 keywords.")),
    geo: z.string().trim().regex(/^[A-Z]{2}$/, "Use a 2-letter country code, e.g. CA."),
    languages: z.array(z.enum(["en", "fr"])).min(1, "Pick at least one language."),
    brand_guidelines: z.string().trim().max(20000).optional(),
    tone_of_voice: z.string().trim().max(20000).optional(),
    target_audience: z.string().trim().max(20000).optional(),
    target_word_min: z.coerce.number().int().min(300).max(5000),
    target_word_max: z.coerce.number().int().min(300).max(6000),
  })
  .refine((s) => s.target_word_max >= s.target_word_min, {
    path: ["target_word_max"],
    message: "Maximum must be at least the minimum.",
  });

export type SettingsInput = z.input<typeof settingsSchema>;
export type SettingsFieldErrors = Partial<Record<keyof SettingsInput, string>>;
