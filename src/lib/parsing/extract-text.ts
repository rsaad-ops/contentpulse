import "server-only";

/** Max characters kept per document (keeps prompts small and fast). */
export const MAX_DOC_CHARS = 60_000;

export class UnsupportedFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsupportedFileError";
  }
}

function clean(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_DOC_CHARS);
}

/** Extracts plain text from .txt, .md, .pdf or .docx bytes. */
export async function extractText(bytes: Uint8Array, fileName: string): Promise<string> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";

  if (ext === "txt" || ext === "md" || ext === "markdown") {
    return clean(new TextDecoder("utf-8").decode(bytes));
  }
  if (ext === "pdf") {
    const { extractText: pdfText } = await import("unpdf");
    const { text } = await pdfText(new Uint8Array(bytes), { mergePages: true });
    const out = clean(text);
    if (!out) throw new UnsupportedFileError("This PDF has no selectable text (it may be a scanned image).");
    return out;
  }
  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return clean(value);
  }
  throw new UnsupportedFileError("Unsupported file type. Use .txt, .md, .pdf or .docx.");
}
