import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Generate · ContentPulse AI" };

export default async function GeneratePage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Generate" description="Create trend-driven blog drafts." />
      <ComingSoon phase={4}>
        Choose 1, 2, 4 or 6 topics in English, French or both, and watch the drafts being written live.
      </ComingSoon>
    </>
  );
}
