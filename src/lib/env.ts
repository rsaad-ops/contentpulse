import "server-only";
import { z } from "zod";

/**
 * Server-side environment variables, validated on first use.
 * Validation is lazy (not at import time) so `next build` works
 * without secrets; a missing value fails loudly at runtime instead.
 */
const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OWNER_EMAIL: z.email().transform((v) => v.trim().toLowerCase()),
  MONTHLY_GENERATION_LIMIT: z.coerce.number().int().positive().default(5),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Missing or invalid environment variables: ${missing}. ` +
        "Check .env.local (local) or Netlify → Site configuration → Environment variables.",
    );
  }
  cached = parsed.data;
  return cached;
}
