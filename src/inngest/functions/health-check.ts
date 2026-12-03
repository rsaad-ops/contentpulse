import { inngest } from "../client";

/**
 * Tiny function used to confirm the Inngest wiring works end to end.
 * Send the event "app/health.check" from the Inngest dashboard to test.
 * Real jobs (scraping, context building, blog generation) arrive in Phases 3–4.
 */
export const healthCheck = inngest.createFunction(
  { id: "health-check", triggers: [{ event: "app/health.check" }] },
  async ({ step }) => {
    const at = await step.run("record-time", () => new Date().toISOString());
    return { ok: true, at };
  },
);
