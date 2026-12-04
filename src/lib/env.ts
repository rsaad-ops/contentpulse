import "server-only";
import { z } from "zod";

/**
 * Server-side environment variables, validated lazily (on first use) so
 * `next build` works without secrets. Each feature has its own getter, so
 * a missing Google key only breaks the Google feature, not the whole app.
 */

function parse<T extends z.ZodType>(schema: T, feature: string): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const missing = [...new Set(result.error.issues.map((i) => i.path.join(".")))].join(", ");
    throw new MissingConfigError(feature, missing);
  }
  return result.data;
}

export class MissingConfigError extends Error {
  constructor(
    readonly feature: string,
    readonly variables: string,
  ) {
    super(
      `${feature} is not configured: missing or invalid ${variables}. ` +
        "Add it in .env.local (local) or Netlify → Site configuration → Environment variables, then redeploy.",
    );
    this.name = "MissingConfigError";
  }
}

const coreSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OWNER_EMAIL: z.email().transform((v) => v.trim().toLowerCase()),
  MONTHLY_GENERATION_LIMIT: z.coerce.number().int().positive().default(5),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
});

let core: z.infer<typeof coreSchema> | undefined;
/** Core settings every page needs (Supabase + owner). */
export function serverEnv() {
  return (core ??= parse(coreSchema, "The app"));
}

const encryptionSchema = z.object({
  ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64-encoded"),
});
export function encryptionEnv() {
  return parse(encryptionSchema, "Credential encryption");
}

const anthropicSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1),
  ANTHROPIC_MODEL: z.string().min(1).default("claude-opus-5-5"),
});
export function anthropicEnv() {
  return parse(anthropicSchema, "AI (Anthropic)");
}

const firecrawlSchema = z.object({ FIRECRAWL_API_KEY: z.string().min(1) });
export function firecrawlEnv() {
  return parse(firecrawlSchema, "Website reading (Firecrawl)");
}

const googleSchema = z.object({
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_REDIRECT_URI: z.url(),
});
export function googleEnv() {
  return parse(googleSchema, "Google connection");
}

/** True when a feature's variables are present (for showing friendly UI hints). */
export function isConfigured(getter: () => unknown): boolean {
  try {
    getter();
    return true;
  } catch {
    return false;
  }
}

const serpapiSchema = z.object({ SERPAPI_API_KEY: z.string().min(1) });
export function serpapiEnv() {
  return parse(serpapiSchema, "Google Trends (SerpApi)");
}

/** Inngest can run: dev mode locally, or both production keys set. */
export function inngestConfigured(): boolean {
  if (process.env.INNGEST_DEV) return true;
  return Boolean(process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY);
}
