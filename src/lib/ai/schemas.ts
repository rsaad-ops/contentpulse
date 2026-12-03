import { z } from "zod";

/** Short summary of one scraped source. */
export const SourceSummary = z.object({
  summary: z.string().describe("2–4 sentences: who this is and what they publish."),
  topics: z.array(z.string()).max(25).describe("Main recurring topics or themes, short phrases."),
});
export type SourceSummary = z.infer<typeof SourceSummary>;

/** Context Brief: built once, reused in every writing prompt. */
export const ContextBrief = z.object({
  companySummary: z.string(),
  offerings: z.array(z.string()),
  audiencePersonas: z.array(
    z.object({ name: z.string(), pains: z.array(z.string()), goals: z.array(z.string()) }),
  ),
  voice: z.object({
    tone: z.array(z.string()),
    doList: z.array(z.string()),
    dontList: z.array(z.string()),
  }),
  competitorsAngles: z.array(z.string()),
  industryThemes: z.array(z.string()),
  existingTopics: z.array(z.string()),
});
export type ContextBrief = z.infer<typeof ContextBrief>;
