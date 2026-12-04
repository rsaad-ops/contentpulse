import { eventType } from "inngest";
import { z } from "zod";

/** Typed, validated events that trigger background jobs. */

export const sourceScrapeRequested = eventType("sources/scrape.requested", {
  schema: z.object({ sourceId: z.uuid(), userId: z.uuid() }),
});

export const brandDocExtractRequested = eventType("brand-docs/extract.requested", {
  schema: z.object({ documentId: z.uuid(), userId: z.uuid() }),
});

export const contextBuildRequested = eventType("context/build.requested", {
  schema: z.object({ userId: z.uuid(), reason: z.string().max(200) }),
});

export const batchGenerateRequested = eventType("blog/batch.generate", {
  schema: z.object({ jobId: z.uuid(), userId: z.uuid() }),
});

export const batchCancelRequested = eventType("blog/batch.cancel", {
  schema: z.object({ jobId: z.uuid(), userId: z.uuid() }),
});
