import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DRAFT_STATUS_LABELS, TREND_LABELS } from "@/lib/drafts";
import { PageHeader } from "@/components/page-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Review · ContentPulse AI" };

export default async function ReviewPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blog_drafts")
    .select("id, title, language, status, word_count, trend_source_type, trend_source, error, created_at, topic_group")
    .order("created_at", { ascending: false })
    .limit(60);
  const drafts = data ?? [];
  const writing = drafts.some((d) => d.status === "generating");

  return (
    <>
      <PageHeader title="Review" description="Read your drafts. Editing, regenerating and sending to WordPress arrive in Phase 5." />
      <AutoRefresh active={writing} />
      {error ? (
        <p role="alert" className="text-sm text-destructive">Could not load drafts. Refresh to try again.</p>
      ) : drafts.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No drafts yet. <Link href="/dashboard/generate" className="underline">Generate your first batch</Link>.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y">
              {drafts.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/dashboard/review/${d.id}`}
                    className="flex flex-col gap-1.5 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{d.title ?? "Untitled"}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {d.trend_source_type ? `${TREND_LABELS[d.trend_source_type]} · ` : ""}
                        {d.word_count ? `${d.word_count.toLocaleString("en-CA")} words · ` : ""}
                        {new Date(d.created_at).toLocaleDateString("en-CA")}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="secondary">{d.language.toUpperCase()}</Badge>
                      <Badge variant={d.status === "pending_approval" ? "default" : "secondary"}>{DRAFT_STATUS_LABELS[d.status]}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
