import { describe, expect, it } from "vitest";
import { mapCategory } from "./categories";
import { normalizeUrl, rowsToCandidates } from "./import";

describe("normalizeUrl", () => {
  it.each([
    ["example.com", "https://example.com"],
    ["  https://Example.COM/ ", "https://example.com"],
    ["http://example.com/blog/", "http://example.com/blog"],
    ["https://example.com/a#top", "https://example.com/a"],
    ["https://example.com/?p=1", "https://example.com/?p=1"],
  ])("%s → %s", (input, out) => expect(normalizeUrl(input)).toBe(out));

  it.each(["", "not a url", "ftp://example.com", "localhost", "https://u:p@x.com", 42])("rejects %s", (v) =>
    expect(normalizeUrl(v)).toBeNull(),
  );
});

describe("mapCategory", () => {
  it.each([
    ["competitor", "competitor"],
    ["Competitor", "competitor"],
    ["Concurrent", "competitor"],
    ["industry_publication", "industry_publication"],
    ["Publisher", "industry_publication"],
    ["Media", "industry_publication"],
    ["Association", "industry_association"],
    ["Our website", "existing_website"],
    ["our blog", "existing_blog"],
    ["Notre site web", "existing_website"],
    ["Éditeur", "industry_publication"],
  ])("%s → %s", (input, out) => expect(mapCategory(input)).toBe(out));

  it("returns null for unknown values", () => {
    expect(mapCategory("banana")).toBeNull();
    expect(mapCategory("")).toBeNull();
    expect(mapCategory(undefined)).toBeNull();
  });
});

describe("rowsToCandidates", () => {
  it("maps loose headers, flags problems and duplicates", () => {
    const { candidates, error } = rowsToCandidates(
      [
        ["Website", "Type", "Name", "Comments"],
        ["acme.com", "Competitor", "Acme", "Main rival"],
        ["https://acme.com/", "competitor", "", ""],
        ["", "Media", "", ""],
        ["news.ca", "banana", "", ""],
        ["", "", "", ""],
        ["already.com", "association", "", ""],
      ],
      ["https://already.com"],
    );
    expect(error).toBeUndefined();
    expect(candidates).toHaveLength(5);
    expect(candidates[0]).toMatchObject({ url: "https://acme.com", category: "competitor", name: "Acme", notes: "Main rival", problems: [] });
    expect(candidates[1].problems).toContain("Duplicate");
    expect(candidates[2].problems).toContain("Missing web address");
    expect(candidates[3].problems).toContain('Unknown category "banana"');
    expect(candidates[4].problems).toContain("Duplicate");
  });

  it("explains a missing url column", () => {
    expect(rowsToCandidates([["foo", "bar"], ["a", "b"]]).error).toMatch(/url/);
    expect(rowsToCandidates([["url"]]).error).toMatch(/header/);
  });
});
