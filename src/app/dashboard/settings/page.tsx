import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { ContextBrief } from "@/lib/ai/schemas";
import { SettingsForm } from "./settings-form";
import { ContextBriefCard } from "./context-brief-card";

export const metadata = { title: "Brand & settings · ContentPulse AI" };

export default async function SettingsPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("*").maybeSingle();
  const parsedBrief = ContextBrief.safeParse(data?.context_brief);
  const brief = parsedBrief.success ? parsedBrief.data : null;

  return (
    <>
      <PageHeader
        title="Brand & settings"
        description="Tell ContentPulse about your business, market and voice."
      />
      {error ? (
        <p role="alert" className="mb-4 text-sm text-destructive">
          Could not load your settings. Refresh the page to try again.
        </p>
      ) : null}
      <SettingsForm initial={data} />
      <ContextBriefCard brief={brief} updatedAt={data?.context_brief_updated_at ?? null} />
    </>
  );
}
