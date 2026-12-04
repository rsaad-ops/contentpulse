"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { cancelGeneration } from "./actions";
import { Button } from "@/components/ui/button";

export function JobProgress({
  job,
}: {
  job: { id: string; progress: number; current_step: string | null; total_posts: number | null; completed_count: number };
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium">{job.current_step ?? "Working…"}</span>
        <span className="tabular-nums text-muted-foreground">{job.progress}%</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.progress}
        aria-label="Generation progress"
      >
        <div className="h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${Math.max(job.progress, 3)}%` }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {job.completed_count} of {job.total_posts ?? "?"} posts done. You can leave this page; it keeps going.
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (!confirm("Cancel this batch? Posts already written are kept.")) return;
            startTransition(async () => {
              const r = await cancelGeneration(job.id);
              if (r.ok) toast.success(r.message);
              else toast.error(r.message);
            });
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
