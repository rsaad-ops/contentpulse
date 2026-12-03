import type { SourceCategory } from "@/types/database";
import { mapCategory } from "./categories";

/**
 * Pure helpers for importing sources from a spreadsheet (runs in the
 * browser for the preview and on the server for validation).
 */

export type CandidateSource = {
  rowNumber: number; // spreadsheet row (1 = header)
  url: string | null;
  rawUrl: string;
  category: SourceCategory | null;
  rawCategory: string;
  name: string | null;
  notes: string | null;
  problems: string[];
};

const HEADER_ALIASES: Record<"url" | "category" | "name" | "notes", RegExp> = {
  url: /^(url|urls|link|lien|website|site|site_web|web_address|address|adresse|domain|domaine)$/,
  category: /^(category|categorie|type|kind|group|groupe|segment)$/,
  name: /^(name|nom|title|titre|organization|organisation|company|entreprise|publisher)$/,
  notes: /^(notes?|comment|comments|commentaire|commentaires|description|remarks?)$/,
};

function normHeader(h: unknown) {
  return String(h ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s-]+/g, "_");
}

/** Returns column indexes for url/category/name/notes, or null if no URL column is found. */
export function mapHeaders(header: unknown[]) {
  const idx: Partial<Record<keyof typeof HEADER_ALIASES, number>> = {};
  header.forEach((h, i) => {
    const n = normHeader(h);
    for (const [key, re] of Object.entries(HEADER_ALIASES) as [keyof typeof HEADER_ALIASES, RegExp][]) {
      if (idx[key] === undefined && re.test(n)) idx[key] = i;
    }
  });
  return idx.url === undefined ? null : idx;
}

/** Adds https:// when missing, lowercases the host, drops #fragments and trailing slashes. */
export function normalizeUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let raw = input.trim();
  if (!raw) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname.includes(".") || url.username || url.password) return null;
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  let out = url.toString();
  if (out.endsWith("/") && url.pathname === "/" && !url.search) out = out.slice(0, -1);
  else if (out.endsWith("/") && !url.search) out = out.replace(/\/+$/, "");
  return out;
}

const cell = (row: unknown[], i: number | undefined) =>
  i === undefined ? "" : String(row[i] ?? "").trim();

/**
 * Turns raw spreadsheet rows (first row = headers) into candidates with
 * problems flagged. `existingUrls` are already saved and get marked as duplicates.
 */
export function rowsToCandidates(
  rows: unknown[][],
  existingUrls: Iterable<string> = [],
): { candidates: CandidateSource[]; error?: string } {
  const nonEmpty = rows.filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
  if (nonEmpty.length < 2) {
    return { candidates: [], error: "The file needs a header row and at least one website row." };
  }
  const header = nonEmpty[0];
  const idx = mapHeaders(header);
  if (!idx) {
    return {
      candidates: [],
      error: 'Couldn\'t find a "url" column. Use the template headers: url, category, name, notes.',
    };
  }

  const seen = new Set(existingUrls);
  const candidates = nonEmpty.slice(1).map((row, i): CandidateSource => {
    const rawUrl = cell(row, idx.url);
    const rawCategory = cell(row, idx.category);
    const url = normalizeUrl(rawUrl);
    const category = mapCategory(rawCategory);
    const problems: string[] = [];
    if (!url) problems.push(rawUrl ? "Invalid web address" : "Missing web address");
    if (!category) problems.push(rawCategory ? `Unknown category "${rawCategory}"` : "Missing category");
    if (url && seen.has(url)) problems.push("Duplicate");
    if (url) seen.add(url);
    return {
      rowNumber: i + 2,
      url,
      rawUrl,
      category,
      rawCategory,
      name: cell(row, idx.name).slice(0, 200) || null,
      notes: cell(row, idx.notes).slice(0, 1000) || null,
      problems,
    };
  });
  return { candidates };
}
