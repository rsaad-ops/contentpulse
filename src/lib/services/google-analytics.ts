import "server-only";
import { fetchJson } from "./http";

export type Ga4Property = { id: string; name: string; account: string };

type AccountSummaries = {
  accountSummaries?: Array<{
    displayName?: string;
    propertySummaries?: Array<{ property: string; displayName?: string }>;
  }>;
  nextPageToken?: string;
};

export async function listGa4Properties(accessToken: string): Promise<Ga4Property[]> {
  const out: Ga4Property[] = [];
  let pageToken = "";
  for (let i = 0; i < 5; i++) {
    const url = `https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ""}`;
    const data = await fetchJson<AccountSummaries>("Google Analytics", url, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    for (const acc of data.accountSummaries ?? []) {
      for (const p of acc.propertySummaries ?? []) {
        out.push({ id: p.property, name: p.displayName ?? p.property, account: acc.displayName ?? "" });
      }
    }
    if (!data.nextPageToken) break;
    pageToken = encodeURIComponent(data.nextPageToken);
  }
  return out;
}

export type TopPage = { path: string; title: string; views: number; engagementSeconds: number };

type RunReport = { rows?: Array<{ dimensionValues: { value: string }[]; metricValues: { value: string }[] }> };

/** Top pages by views over the last `days` days. `propertyId` looks like "properties/123". */
export async function getTopPages(accessToken: string, propertyId: string, days = 90, limit = 25): Promise<TopPage[]> {
  if (!/^properties\/\d+$/.test(propertyId)) throw new Error("Invalid GA4 property.");
  const data = await fetchJson<RunReport>(
    "Google Analytics",
    `https://analyticsdata.googleapis.com/v1beta/${propertyId}:runReport`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({
        dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
        dimensions: [{ name: "pagePath" }, { name: "pageTitle" }],
        metrics: [{ name: "screenPageViews" }, { name: "userEngagementDuration" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit,
      }),
    },
  );
  return (data.rows ?? []).map((r) => ({
    path: r.dimensionValues[0]?.value ?? "",
    title: r.dimensionValues[1]?.value ?? "",
    views: Number(r.metricValues[0]?.value ?? 0),
    engagementSeconds: Number(r.metricValues[1]?.value ?? 0),
  }));
}
