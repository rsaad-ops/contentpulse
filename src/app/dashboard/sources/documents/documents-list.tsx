"use client";

import { useTransition } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { BrandDocumentRow } from "@/types/database";
import { BRAND_DOC_LABELS } from "@/lib/brand-docs";
import { deleteBrandDocument, retryBrandDocument } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Doc = Pick<BrandDocumentRow, "id" | "file_name" | "kind" | "status" | "error" | "size_bytes" | "extracted_text">;

const STATUS: Record<Doc["status"], string> = {
  pending: "Waiting",
  processing: "Reading…",
  done: "Ready",
  failed: "Failed",
};

export function DocumentsList({ docs }: { docs: Doc[] }) {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  if (docs.length === 0) return <p className="text-sm text-muted-foreground">No documents yet.</p>;

  return (
    <ul className="divide-y rounded-md border">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{d.file_name}</div>
            <div className="text-xs text-muted-foreground">
              {BRAND_DOC_LABELS[d.kind]}
              {d.size_bytes ? ` · ${Math.max(1, Math.round(d.size_bytes / 1024))} KB` : ""}
              {d.status === "done" && d.extracted_text ? ` · ${d.extracted_text.length.toLocaleString()} characters read` : ""}
            </div>
            {d.status === "failed" && d.error ? <div className="text-xs text-destructive">{d.error}</div> : null}
          </div>
          <Badge variant={d.status === "done" ? "default" : "secondary"}>{STATUS[d.status]}</Badge>
          {d.status === "failed" ? (
            <Button variant="ghost" size="sm" title="Try again" aria-label={`Read ${d.file_name} again`} disabled={pending} onClick={() => run(() => retryBrandDocument(d.id))}>
              <RefreshCw />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            title="Remove"
            aria-label={`Remove ${d.file_name}`}
            disabled={pending}
            onClick={() => {
              if (confirm(`Remove ${d.file_name}?`)) run(() => deleteBrandDocument(d.id));
            }}
          >
            <Trash2 />
          </Button>
        </li>
      ))}
    </ul>
  );
}
