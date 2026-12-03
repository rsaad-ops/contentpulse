import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Review · ContentPulse AI" };

export default async function ReviewPage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Review" description="Edit, approve and send drafts to WordPress." />
      <ComingSoon phase={5}>
        Step through drafts, edit content and SEO fields, regenerate with feedback, and approve to send
        to WordPress as a draft.
      </ComingSoon>
    </>
  );
}
