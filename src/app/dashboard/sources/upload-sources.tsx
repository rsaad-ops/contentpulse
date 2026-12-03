"use client";

import { useMemo, useState, useTransition } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import type { SourceCategory } from "@/types/database";
import { importSources } from "./actions";
import { CATEGORY_LABELS, SOURCE_CATEGORIES } from "@/lib/sources/categories";
import { rowsToCandidates, type CandidateSource } from "@/lib/sources/import";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

async function readRows(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const Papa = (await import("papaparse")).default;
    return new Promise((resolve, reject) => {
      Papa.parse<unknown[]>(file, {
        skipEmptyLines: true,
        complete: (r) => resolve(r.data),
        error: (e) => reject(e),
      });
    });
  }
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    return (await readSheet(file)) as unknown[][];
  }
  throw new Error("Please upload a .xlsx or .csv file. (Old .xls files: re-save as .xlsx.)");
}

export function UploadSources({ existingUrls }: { existingUrls: string[] }) {
  const [candidates, setCandidates] = useState<CandidateSource[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [pending, startTransition] = useTransition();

  const importable = useMemo(
    () => (candidates ?? []).filter((c) => c.url && c.category && !c.problems.includes("Duplicate")),
    [candidates],
  );

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("That file is larger than 5 MB.");
    try {
      const rows = await readRows(file);
      const { candidates: list, error } = rowsToCandidates(rows, existingUrls);
      if (error) return toast.error(error);
      setFileName(file.name);
      setCandidates(list);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that file.");
    }
  }

  function setCategory(rowNumber: number, category: SourceCategory) {
    setCandidates((list) =>
      (list ?? []).map((c) =>
        c.rowNumber === rowNumber
          ? { ...c, category, problems: c.problems.filter((p) => !/category/i.test(p)) }
          : c,
      ),
    );
  }

  function onImport() {
    startTransition(async () => {
      const result = await importSources(
        importable.map((c) => ({ url: c.url!, category: c.category!, name: c.name, notes: c.notes })),
      );
      if (result.ok) {
        toast.success(result.message);
        setCandidates(null);
      } else toast.error(result.message);
    });
  }

  if (!candidates) {
    return (
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground hover:bg-muted/40">
        <FileSpreadsheet className="size-6" />
        <span>
          <span className="font-medium text-foreground">Upload a spreadsheet</span> (.xlsx or .csv) with the
          columns <code>url</code>, <code>category</code>, <code>name</code>, <code>notes</code>
        </span>
        <span className="text-xs">You&apos;ll see a preview before anything is saved.</span>
        <input
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
    );
  }

  const problemCount = candidates.length - importable.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          <span className="font-medium">{fileName}</span>: {candidates.length} rows · {importable.length} ready
          {problemCount ? ` · ${problemCount} will be skipped` : ""}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setCandidates(null)} disabled={pending}>
            Cancel
          </Button>
          <Button size="sm" onClick={onImport} disabled={pending || importable.length === 0}>
            <Upload /> {pending ? "Importing…" : `Import ${importable.length}`}
          </Button>
        </div>
      </div>
      <div className="max-h-96 overflow-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-2">Row</th>
              <th className="p-2">Web address</th>
              <th className="p-2">Category</th>
              <th className="p-2">Name</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((c) => {
              const ok = c.url && c.category && !c.problems.includes("Duplicate");
              return (
                <tr key={c.rowNumber} className="border-t align-top">
                  <td className="p-2 tabular-nums text-muted-foreground">{c.rowNumber}</td>
                  <td className="max-w-56 truncate p-2" title={c.url ?? c.rawUrl}>
                    {c.url ?? <span className="text-destructive">{c.rawUrl || "—"}</span>}
                  </td>
                  <td className="p-2">
                    <Select
                      aria-label={`Category for row ${c.rowNumber}`}
                      className="h-8 min-w-40"
                      value={c.category ?? ""}
                      aria-invalid={!c.category}
                      onChange={(e) => setCategory(c.rowNumber, e.target.value as SourceCategory)}
                    >
                      <option value="" disabled>
                        Choose…
                      </option>
                      {SOURCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="max-w-40 truncate p-2">{c.name ?? ""}</td>
                  <td className="p-2 text-xs">
                    {ok ? (
                      <span className="text-success">Ready</span>
                    ) : (
                      <span className="text-destructive">{c.problems.join(" · ")}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
