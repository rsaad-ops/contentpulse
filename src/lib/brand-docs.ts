import type { Enums } from "@/types/database";

export const BRAND_DOC_KINDS = ["brand_guidelines", "tone_of_voice", "audience_persona", "other"] as const satisfies readonly Enums<"brand_doc_kind">[];

export const BRAND_DOC_LABELS: Record<Enums<"brand_doc_kind">, string> = {
  brand_guidelines: "Brand guidelines",
  tone_of_voice: "Tone of voice",
  audience_persona: "Audience persona",
  other: "Other",
};

export const BRAND_DOC_MAX_BYTES = 10 * 1024 * 1024;
export const BRAND_DOC_EXTENSIONS = [".txt", ".md", ".pdf", ".docx"];

/** Storage-safe file name: keeps letters, digits, dot, dash, underscore. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return (cleaned || "document").slice(-100);
}
