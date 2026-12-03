"use client";

import { useTransition } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SourceRow } from "@/types/database";
import { deleteSource, rescrapeSource } from "./actions";
import { CATEGORY_LABELS } from "@/lib/sources/categories";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Row = Pick<
  SourceRow,
  "id" | "url" | "name" | "category" | "scrape_status" | "scrape_error" | "pages_count" | "summary" | "last_scraped_at"
>;

const STATUS: Record<Row["scrape_status"], { label: string; className: string }> = {
  pending: { label: "Waiting", className: "bg-secondary text-secondary-foreground" },
  scraping: { label: "Reading…", className: "bg-secondary text-secondary-foreground animate-pulse" },
  done: { label: "Done", className: "bg-success/15 text-success border-transparent" },
  failed: { label: "Failed", className: "bg-destructive/15 text-destructive border-transparent" },
};

export function SourcesTable({ sources }: { sources: Row[] }) {
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  if (sources.length === 0) {
    return <p className="text-sm text-muted-foreground">No websites yet. Add one above or upload a spreadsheet.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-xs text-muted-foreground">
          <tr>
            <th className="p-2">Website</th>
            <th className="p-2">Category</th>
            <th className="p-2">Status</th>
            <th className="p-2 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {sources.map((s) => (
            <tr key={s.id} className="border-t align-top">
              <td className="max-w-80 p-2">
                <div className="truncate font-medium">{s.name ?? new URL(s.url).hostname}</div>
                <a href={s.url} target="_blank" rel="noreferrer" className="block truncate text-xs text-muted-foreground hover:underline">
                  {s.url}
                </a>
                {s.summary ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.summary}</p> : null}
              </td>
              <td className="whitespace-nowrap p-2">{CATEGORY_LABELS[s.category]}</td>
              <td className="p-2">
                <Badge variant="outline" className={STATUS[s.scrape_status].className}>
                  {STATUS[s.scrape_status].label}
                </Badge>
                {s.scrape_status === "done" ? (
                  <div className="mt-1 text-xs text-muted-foreground">{s.pages_count} pages</div>
                ) : null}
                {s.scrape_status === "failed" && s.scrape_error ? (
                  <div className="mt-1 max-w-56 text-xs text-destructive">{s.scrape_error}</div>
                ) : null}
              </td>
              <td className="whitespace-nowrap p-2 text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  title="Read again"
                  aria-label={`Read ${s.url} again`}
                  disabled={pending || s.scrape_status === "scraping"}
                  onClick={() => run(() => rescrapeSource(s.id))}
                >
                  <RefreshCw />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  title="Remove"
                  aria-label={`Remove ${s.url}`}
                  disabled={pending}
                  onClick={() => {
                    if (confirm(`Remove ${s.url}?`)) run(() => deleteSource(s.id));
                  }}
                >
                  <Trash2 />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
