import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Brand & settings · ContentPulse AI" };

export default async function SettingsPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("*").maybeSingle();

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
    </>
  );
}
