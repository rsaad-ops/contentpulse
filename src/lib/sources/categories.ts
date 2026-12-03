import type { SourceCategory } from "@/types/database";

export const SOURCE_CATEGORIES = [
  "existing_website",
  "existing_blog",
  "competitor",
  "industry_publication",
  "industry_association",
] as const satisfies readonly SourceCategory[];

export const CATEGORY_LABELS: Record<SourceCategory, string> = {
  existing_website: "Our website",
  existing_blog: "Our blog",
  competitor: "Competitor",
  industry_publication: "Industry publication",
  industry_association: "Industry association",
};

/** Accepts exact values and friendly words (EN + FR) from spreadsheets. */
export function mapCategory(raw: unknown): SourceCategory | null {
  if (typeof raw !== "string") return null;
  const v = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s-]+/g, "_");
  if (!v) return null;
  if ((SOURCE_CATEGORIES as readonly string[]).includes(v)) return v as SourceCategory;
  if (/blog/.test(v) && /(our|existing|own|notre|nos|mon)/.test(v)) return "existing_blog";
  if (/(our|existing|own|notre|nos|mon)/.test(v) && /(site|website|web)/.test(v)) return "existing_website";
  if (/^blog$/.test(v)) return "existing_blog";
  if (/(competitor|competition|rival|concurrent)/.test(v)) return "competitor";
  if (/(association|assoc|federation|council|conseil|chamber|chambre|institute|institut|society|societe)/.test(v))
    return "industry_association";
  if (/(publication|publisher|media|medium|magazine|news|journal|press|presse|editeur|revue|blogger)/.test(v))
    return "industry_publication";
  return null;
}
