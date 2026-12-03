import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Sources · ContentPulse AI" };

export default async function SourcesPage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Sources" description="Websites, competitors, industry publications, Google and WordPress." />
      <ComingSoon phase={3}>
        Add URLs or upload a spreadsheet, upload brand documents, connect Google Analytics / Search
        Console, and connect WordPress.
      </ComingSoon>
    </>
  );
}
