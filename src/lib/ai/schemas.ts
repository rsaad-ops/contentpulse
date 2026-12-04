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

/** Topic selection for a batch. */
export const TopicPlan = z.object({
  topics: z
    .array(
      z.object({
        workingTitle: z.string(),
        angle: z.string().describe("The specific point of view and what the reader will learn."),
        focusKeyword: z.string(),
        secondaryKeywords: z.array(z.string()).max(8),
        trendSource: z.string().describe("What inspired it, e.g. \"Google Trends: 'ai marketing tools' (rising +250%)\"."),
        trendSourceType: z.enum(["google_trends", "industry", "gsc"]),
        whyNotDuplicate: z.string(),
        internalLinks: z
          .array(z.object({ url: z.string(), anchorText: z.string() }))
          .max(5)
          .describe("Only URLs from the provided list of our own pages."),
      }),
    )
    .min(1)
    .max(6),
});
export type TopicPlan = z.infer<typeof TopicPlan>;
export type PlannedTopic = TopicPlan["topics"][number];

/** One written blog post. */
export const BlogPost = z.object({
  title: z.string().describe("Under 60 characters, includes the focus keyword."),
  slug: z.string().describe("kebab-case, lowercase, no accents."),
  metaDescription: z.string().describe("140–160 characters."),
  focusKeyword: z.string(),
  targetKeywords: z.array(z.string()).max(8),
  contentMarkdown: z.string().describe("The article body in Markdown, ## and ### headings only (no #)."),
});
export type BlogPost = z.infer<typeof BlogPost>;
