import "server-only";
import Firecrawl from "@mendable/firecrawl-js";
import { firecrawlEnv } from "@/lib/env";
import type { SourceCategory } from "@/types/database";

/** How many pages to read per source, by category (keeps Firecrawl credits low). */
export const CRAWL_LIMITS: Record<SourceCategory, number> = {
  existing_website: 25,
  existing_blog: 40,
  competitor: 10,
  industry_publication: 10,
  industry_association: 10,
};

export type CrawledPage = { url: string; title: string | null; markdown: string; publishedAt: string | null };

function client() {
  return new Firecrawl({ apiKey: firecrawlEnv().FIRECRAWL_API_KEY });
}

export async function startCrawl(url: string, category: SourceCategory): Promise<string> {
  const res = await client().startCrawl(url, {
    limit: CRAWL_LIMITS[category],
    sitemap: "include",
    ignoreQueryParameters: true,
    deduplicateSimilarURLs: true,
    scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
  });
  return res.id;
}

export type CrawlCheck =
  | { state: "running"; completed: number; total: number }
  | { state: "failed"; reason: string }
  | { state: "completed"; pages: CrawledPage[] };

function validDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function checkCrawl(jobId: string): Promise<CrawlCheck> {
  const job = await client().getCrawlStatus(jobId, { autoPaginate: true, maxResults: 60 });
  if (job.status === "scraping") return { state: "running", completed: job.completed, total: job.total };
  if (job.status !== "completed") return { state: "failed", reason: `The website reader stopped (${job.status}).` };
  const pages: CrawledPage[] = [];
  for (const doc of job.data) {
    const meta = (doc.metadata ?? {}) as Record<string, unknown>;
    const url = (meta.url ?? meta.sourceURL) as string | undefined;
    if (!url || !doc.markdown) continue;
    pages.push({
      url,
      title: typeof meta.title === "string" ? meta.title.slice(0, 300) : null,
      markdown: doc.markdown,
      publishedAt: validDate(meta.publishedTime ?? meta["article:published_time"]),
    });
  }
  return { state: "completed", pages };
}
