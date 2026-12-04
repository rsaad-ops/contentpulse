import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { anthropicEnv, inngestConfigured, isConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { monthlyUsage } from "@/lib/generation/cap";
import { PageHeader } from "@/components/page-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GenerateForm } from "./generate-form";
import { JobProgress } from "./job-progress";

export const metadata = { title: "Generate · ContentPulse AI" };

const STATUS_LABEL = { queued: "Waiting", running: "Running", completed: "Done", failed: "Failed", cancelled: "Cancelled" } as const;

export default async function GeneratePage() {
  const owner = await requireOwner();
  const supabase = await createClient();
  const [usage, { data: jobs }, { data: settings }] = await Promise.all([
    monthlyUsage(supabase, owner.id),
    supabase
      .from("generation_jobs")
      .select("id, status, requested_count, languages, total_posts, completed_count, progress, current_step, warnings, error, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("settings").select("languages, context_brief").maybeSingle(),
  ]);

  const active = (jobs ?? []).find((j) => j.status === "queued" || j.status === "running") ?? null;
  const recent = (jobs ?? []).filter((j) => j !== active);
  const langs = settings?.languages ?? ["en"];
  const defaultLanguage = langs.includes("en") && langs.includes("fr") ? "both" : langs.includes("fr") ? "fr" : "en";

  const blockedReason = !isConfigured(anthropicEnv)
    ? "The AI isn't set up yet: add ANTHROPIC_API_KEY in Netlify (setup guide, Part D3)."
    : !inngestConfigured()
      ? "Background processing isn't set up yet: add the Inngest keys in Netlify (setup guide, Part D5)."
      : null;

  return (
    <>
      <PageHeader title="Generate" description="Create trend-driven blog drafts." />
      <AutoRefresh active={Boolean(active)} intervalMs={4000} />
      <div className="flex flex-col gap-6">
        {active ? (
          <Card>
            <CardHeader>
              <CardTitle>Writing your drafts…</CardTitle>
              <CardDescription>
                {active.requested_count} topic{active.requested_count > 1 ? "s" : ""} in {active.languages.map((l) => l.toUpperCase()).join(" + ")}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <JobProgress job={active} />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>New batch</CardTitle>
              <CardDescription>
                ContentPulse checks Google Trends, your industry sources and Search Console, picks fresh topics that
                fit your brand, and writes {"1,200–1,800"}-word drafts for you to review.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {!settings?.context_brief ? (
                <p className="text-sm text-muted-foreground">
                  Tip: your Context Brief isn&apos;t built yet. Drafts will be more on-brand once you&apos;ve added{" "}
                  <Link href="/dashboard/sources" className="underline">sources</Link> and{" "}
                  <Link href="/dashboard/settings" className="underline">brand settings</Link>.
                </p>
              ) : null}
              <GenerateForm remaining={usage.remaining} defaultLanguage={defaultLanguage} blockedReason={blockedReason} />
            </CardContent>
          </Card>
        )}

        {recent.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Recent batches</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {recent.map((j) => (
                  <li key={j.id} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={j.status === "completed" ? "default" : "secondary"}>{STATUS_LABEL[j.status]}</Badge>
                      <span>
                        {j.requested_count} topic{j.requested_count > 1 ? "s" : ""} · {j.languages.map((l) => l.toUpperCase()).join(" + ")}
                      </span>
                      <span className="text-muted-foreground">· {new Date(j.created_at).toLocaleString("en-CA")}</span>
                    </div>
                    {j.current_step ? <span className="text-muted-foreground">{j.current_step}</span> : null}
                    {j.error ? <span className="text-destructive">{j.error}</span> : null}
                    {j.warnings.length ? (
                      <details className="text-xs text-muted-foreground">
                        <summary className="cursor-pointer">{j.warnings.length} note{j.warnings.length > 1 ? "s" : ""}</summary>
                        <ul className="mt-1 list-disc pl-5">
                          {j.warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ul>
              <Link href="/dashboard/review" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
                Go to Review
              </Link>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}
