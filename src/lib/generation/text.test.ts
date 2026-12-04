import { describe, expect, it } from "vitest";
import { checkPost, countWords, slugify, topicOptionState } from "./text";

describe("slugify", () => {
  it("handles French accents, apostrophes and punctuation", () => {
    expect(slugify("L’IA générative en marketing B2B : 5 tendances")).toBe("lia-generative-en-marketing-b2b-5-tendances");
  });
  it("cuts long slugs at a word boundary", () => {
    const s = slugify("a ".repeat(10) + "very long title about account based marketing strategies in canada for 2027", 40);
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith("-")).toBe(false);
  });
  it("matches the database slug rule", () => {
    expect(slugify("  --Hello,, World!!-- ")).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe("countWords", () => {
  it("ignores markdown syntax and link targets", () => {
    expect(countWords("## Heading here\n\nSome **bold** text with a [link](https://x.com/a-b).")).toBe(8);
  });
  it("counts French contractions as one word", () => {
    expect(countWords("L’équipe d’aujourd’hui")).toBe(2);
  });
});

describe("checkPost", () => {
  const body = (n: number) => Array.from({ length: n }, () => "word").join(" ");
  const meta = "m".repeat(140);
  it("passes a good post", () => {
    expect(checkPost({ title: "Good title", metaDescription: meta, contentMarkdown: body(1400) }, 1200, 1800).problems).toEqual([]);
  });
  it("flags short posts, bad meta and H1", () => {
    const r = checkPost({ title: "T", metaDescription: "short", contentMarkdown: "# H1\n" + body(500) }, 1200, 1800);
    expect(r.problems).toHaveLength(3);
  });
});

describe("topicOptionState", () => {
  it("greys out options over the remaining cap", () => {
    expect(topicOptionState(5, 2).map((o) => o.allowed)).toEqual([true, true, false, false]);
    expect(topicOptionState(5, 1).map((o) => o.allowed)).toEqual([true, true, true, false]);
    expect(topicOptionState(0, 1).every((o) => !o.allowed)).toBe(true);
  });
});
