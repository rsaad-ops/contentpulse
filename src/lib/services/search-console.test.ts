import { expect, it } from "vitest";
import { findOpportunities } from "./search-console";

it("keeps high-impression, low-CTR or page-1/2 queries, sorted by impressions", () => {
  const rows = [
    { query: "top", clicks: 50, impressions: 400, ctr: 0.12, position: 1.5 },
    { query: "low ctr", clicks: 1, impressions: 500, ctr: 0.002, position: 2 },
    { query: "page two", clicks: 5, impressions: 200, ctr: 0.025, position: 12 },
    { query: "tiny", clicks: 0, impressions: 5, ctr: 0, position: 30 },
  ];
  expect(findOpportunities(rows).map((r) => r.query)).toEqual(["low ctr", "page two"]);
});
