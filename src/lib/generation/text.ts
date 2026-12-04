/** Pure helpers for generated posts: slugs, word counts, length checks, cap maths. */

export function slugify(input: string, maxLength = 70): string {
  const slug = input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= maxLength) return slug || "post";
  const cut = slug.slice(0, maxLength);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, "") || "post";
}

/** Counts words in markdown, ignoring syntax, link targets and code fences. */
export function countWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]+/g, " ");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu);
  return words ? words.length : 0;
}

export type PostCheck = { wordCount: number; problems: string[] };

export const META_MIN = 120;
export const META_MAX = 160;
export const TITLE_MAX = 65;

/** Checks a generated post against the length rules; `problems` is empty when it passes. */
export function checkPost(
  post: { title: string; metaDescription: string; contentMarkdown: string },
  wordMin: number,
  wordMax: number,
): PostCheck {
  const wordCount = countWords(post.contentMarkdown);
  const problems: string[] = [];
  // 5% tolerance so a 1,190-word post isn't rewritten for nothing.
  if (wordCount < Math.floor(wordMin * 0.95)) problems.push(`The article has ${wordCount} words; it must be ${wordMin}–${wordMax}.`);
  if (wordCount > Math.ceil(wordMax * 1.05)) problems.push(`The article has ${wordCount} words; it must be ${wordMin}–${wordMax}.`);
  const meta = post.metaDescription.trim().length;
  if (meta < META_MIN || meta > META_MAX + 5) problems.push(`The meta description has ${meta} characters; it must be ${META_MIN}–${META_MAX}.`);
  if (post.title.trim().length > TITLE_MAX + 10) problems.push(`The title has ${post.title.trim().length} characters; keep it under ${TITLE_MAX}.`);
  if (/^#\s/m.test(post.contentMarkdown)) problems.push("Remove the H1 heading (#) from the article body; the title is separate. Use ## and ### only.");
  return { wordCount, problems };
}

export const TOPIC_OPTIONS = [1, 2, 4, 6] as const;
export type TopicCount = (typeof TOPIC_OPTIONS)[number];

/** Which topic counts fit in the remaining monthly room, given 1 or 2 languages. */
export function topicOptionState(remaining: number, languageCount: number) {
  return TOPIC_OPTIONS.map((count) => {
    const posts = count * languageCount;
    return { count, posts, allowed: posts <= remaining };
  });
}
