import "server-only";
import { serpapiEnv } from "@/lib/env";
import { fetchJson } from "./http";

export type TrendQuery = { query: string; kind: "rising" | "top"; value: string };

type RelatedQueries = {
  related_queries?: {
    rising?: Array<{ query: string; value?: string; extracted_value?: number }>;
    top?: Array<{ query: string; value?: string; extracted_value?: number }>;
  };
  error?: string;
};

/** Estimated cost per SerpApi search (Developer plan ≈ $75 / 5,000 searches). */
export const SERPAPI_COST_PER_SEARCH = 0.015;

/**
 * Google Trends "related queries" for one keyword (Canada, last 3 months):
 * rising = fast-growing searches (the best topic signals), top = most searched.
 */
export async function getRelatedQueries(keyword: string, language: "en" | "fr", geo = "CA"): Promise<TrendQuery[]> {
  const params = new URLSearchParams({
    engine: "google_trends",
    q: keyword.slice(0, 100),
    geo,
    hl: language,
    data_type: "RELATED_QUERIES",
    date: "today 3-m",
    api_key: serpapiEnv().SERPAPI_API_KEY,
  });
  const data = await fetchJson<RelatedQueries>("SerpApi (Google Trends)", `https://serpapi.com/search.json?${params}`, {}, 18_000);
  const rq = data.related_queries ?? {};
  return [
    ...(rq.rising ?? []).slice(0, 10).map((r) => ({ query: r.query, kind: "rising" as const, value: r.value ?? "" })),
    ...(rq.top ?? []).slice(0, 10).map((r) => ({ query: r.query, kind: "top" as const, value: r.value ?? "" })),
  ];
}
