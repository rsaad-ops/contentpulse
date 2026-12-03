import "server-only";
import { fetchJson } from "./http";

export type GscSite = { url: string; permission: string };

export async function listGscSites(accessToken: string): Promise<GscSite[]> {
  const data = await fetchJson<{ siteEntry?: Array<{ siteUrl: string; permissionLevel: string }> }>(
    "Search Console",
    "https://www.googleapis.com/webmasters/v3/sites",
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
  return (data.siteEntry ?? [])
    .filter((s) => s.permissionLevel !== "siteUnverifiedUser")
    .map((s) => ({ url: s.siteUrl, permission: s.permissionLevel }));
}

export type QueryRow = { query: string; clicks: number; impressions: number; ctr: number; position: number };

function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export async function getQueries(accessToken: string, siteUrl: string, days = 90, rowLimit = 500): Promise<QueryRow[]> {
  const data = await fetchJson<{ rows?: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }> }>(
    "Search Console",
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({
        startDate: isoDaysAgo(days + 3), // GSC data lags ~3 days
        endDate: isoDaysAgo(3),
        dimensions: ["query"],
        rowLimit,
      }),
    },
  );
  return (data.rows ?? []).map((r) => ({
    query: r.keys[0] ?? "",
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: r.ctr,
    position: r.position,
  }));
}

/**
 * Keyword opportunities: queries people already see us for (many impressions)
 * but rarely click, or where we rank on page 1–2 but not the top spots.
 */
export function findOpportunities(rows: QueryRow[], limit = 25): QueryRow[] {
  return rows
    .filter((r) => r.impressions >= 30 && (r.ctr < 0.02 || (r.position >= 4 && r.position <= 20)))
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, limit);
}
