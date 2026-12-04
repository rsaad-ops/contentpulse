import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DRAFT_STATUS_LABELS, TREND_LABELS } from "@/lib/drafts";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Draft · ContentPulse AI" };

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{value || "—"}</dd>
    </div>
  );
}

export default async function DraftPage({ params }: PageProps<"/dashboard/review/[id]">) {
  await requireOwner();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: d } = await supabase.from("blog_drafts").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();

  const { data: sibling } = d.topic_group
    ? await supabase.from("blog_drafts").select("id, language").eq("topic_group", d.topic_group).neq("id", d.id).maybeSingle()
    : { data: null };
  const links = Array.isArray(d.internal_links) ? (d.internal_links as { url: string; anchorText: string }[]) : [];

  return (
    <>
      <Link href="/dashboard/review" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All drafts
      </Link>
      <PageHeader title={d.title ?? "Untitled"} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{d.language.toUpperCase()}</Badge>
        <Badge variant={d.status === "pending_approval" ? "default" : "secondary"}>{DRAFT_STATUS_LABELS[d.status]}</Badge>
        {d.word_count ? <span className="text-sm text-muted-foreground">{d.word_count.toLocaleString("en-CA")} words</span> : null}
        {sibling ? (
          <Link href={`/dashboard/review/${sibling.id}`} className="text-sm underline">
            See the {sibling.language === "fr" ? "French" : "English"} version
          </Link>
        ) : null}
      </div>
      {d.error ? (
        <p role="alert" className="mb-6 text-sm text-destructive">
          {d.error}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="min-w-0">
          <CardContent className="pt-6">
            {d.content_markdown ? (
              <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{d.content_markdown}</pre>
            ) : (
              <p className="text-sm text-muted-foreground">No content yet.</p>
            )}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">SEO details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              <Field label="Slug" value={d.slug} />
              <Field label={`Meta description${d.meta_description ? ` (${d.meta_description.length} characters)` : ""}`} value={d.meta_description} />
              <Field label="Focus keyword" value={d.focus_keyword} />
              <Field label="Other keywords" value={d.target_keywords.join(", ")} />
              <Field
                label="Inspired by"
                value={d.trend_source ? `${d.trend_source_type ? TREND_LABELS[d.trend_source_type] + ": " : ""}${d.trend_source}` : null}
              />
              <Field
                label="Internal links"
                value={
                  links.length ? (
                    <ul className="list-disc pl-4">
                      {links.map((l) => (
                        <li key={l.url} className="break-all">{l.url}</li>
                      ))}
                    </ul>
                  ) : null
                }
              />
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
