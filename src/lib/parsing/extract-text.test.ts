import { describe, expect, it } from "vitest";
import { extractText, MAX_DOC_CHARS } from "./extract-text";

const enc = (s: string) => new TextEncoder().encode(s);

describe("extractText", () => {
  it("reads text and markdown, normalizing whitespace", async () => {
    expect(await extractText(enc("Hello\r\n\r\n\r\n\r\nWorld   \n"), "a.txt")).toBe("Hello\n\nWorld");
    expect(await extractText(enc("# Title\n\nBody"), "brand.MD")).toBe("# Title\n\nBody");
  });

  it("caps very long documents", async () => {
    const out = await extractText(enc("x".repeat(MAX_DOC_CHARS + 500)), "big.txt");
    expect(out.length).toBe(MAX_DOC_CHARS);
  });

  it("rejects unsupported types", async () => {
    await expect(extractText(enc("x"), "photo.png")).rejects.toThrow(/Unsupported/);
  });

  it("extracts text from a minimal PDF", async () => {
    // Tiny valid PDF containing the text "Brand voice".
    const objs = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      null, // stream, filled below
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ];
    const stream = "BT /F1 18 Tf 20 70 Td (Brand voice) Tj ET";
    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [];
    objs.forEach((o, i) => {
      offsets.push(pdf.length);
      const body = o ?? `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
      pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((off) => (pdf += `${String(off).padStart(10, "0")} 00000 n \n`));
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    expect(await extractText(enc(pdf), "guide.pdf")).toContain("Brand voice");
  });
});
