"use client";

import { useState, useTransition } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import type { Enums } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import {
  BRAND_DOC_EXTENSIONS,
  BRAND_DOC_KINDS,
  BRAND_DOC_LABELS,
  BRAND_DOC_MAX_BYTES,
  safeFileName,
} from "@/lib/brand-docs";
import { registerBrandDocument } from "./actions";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const MIME_BY_EXT: Record<string, string> = {
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function UploadDocument({ userId }: { userId: string }) {
  const [kind, setKind] = useState<Enums<"brand_doc_kind">>("brand_guidelines");
  const [pending, startTransition] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    const ext = "." + (file.name.toLowerCase().split(".").pop() ?? "");
    if (!BRAND_DOC_EXTENSIONS.includes(ext)) return toast.error("Use a .txt, .md, .pdf or .docx file.");
    if (file.size > BRAND_DOC_MAX_BYTES) return toast.error("That file is larger than 10 MB.");

    startTransition(async () => {
      const supabase = createClient();
      const path = `${userId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const contentType = MIME_BY_EXT[ext];
      const { error } = await supabase.storage.from("brand-docs").upload(path, file, { contentType, upsert: false });
      if (error) {
        toast.error("Upload failed. Please try again.");
        return;
      }
      const result = await registerBrandDocument({
        storagePath: path,
        fileName: file.name,
        mimeType: contentType,
        sizeBytes: file.size,
        kind,
      });
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="kind">Document type</Label>
        <Select id="kind" value={kind} onChange={(e) => setKind(e.target.value as Enums<"brand_doc_kind">)}>
          {BRAND_DOC_KINDS.map((k) => (
            <option key={k} value={k}>
              {BRAND_DOC_LABELS[k]}
            </option>
          ))}
        </Select>
      </div>
      <label
        aria-disabled={pending}
        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground hover:bg-muted/40 aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        <FileUp className="size-4" />
        {pending ? "Uploading…" : "Choose a file (.pdf, .docx, .txt, .md, max 10 MB)"}
        <input
          type="file"
          accept={BRAND_DOC_EXTENSIONS.join(",")}
          className="sr-only"
          disabled={pending}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
