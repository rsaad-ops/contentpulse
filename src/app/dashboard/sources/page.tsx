import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SOURCE_CATEGORIES } from "@/lib/sources/categories";
import { AutoRefresh } from "@/components/auto-refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddSourceForm } from "./add-source-form";
import { SourcesTable } from "./sources-table";
import { UploadSources } from "./upload-sources";

export const metadata = { title: "Sources · ContentPulse AI" };

export default async function SourcesPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sources")
    .select("id, url, name, category, scrape_status, scrape_error, pages_count, summary, last_scraped_at")
    .order("created_at", { ascending: true });

  const sources = (data ?? []).sort(
    (a, b) => SOURCE_CATEGORIES.indexOf(a.category) - SOURCE_CATEGORIES.indexOf(b.category),
  );
  const busy = sources.some((s) => s.scrape_status === "pending" || s.scrape_status === "scraping");

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh active={busy} />
      <Card>
        <CardHeader>
          <CardTitle>Add websites</CardTitle>
          <CardDescription>
            Your website and blog, competitors, industry publications and associations. Each one is read in
            the background and summarized.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <AddSourceForm />
          <UploadSources existingUrls={sources.map((s) => s.url)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your websites ({sources.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load your websites. Refresh to try again.
            </p>
          ) : (
            <SourcesTable sources={sources} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
