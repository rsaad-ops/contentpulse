import { PageHeader } from "@/components/page-header";
import { SourcesTabs } from "./sources-tabs";

export default function SourcesLayout({ children }: LayoutProps<"/dashboard/sources">) {
  return (
    <>
      <PageHeader
        title="Sources"
        description="Everything ContentPulse learns from: websites, brand documents, Google and WordPress."
      />
      <SourcesTabs />
      {children}
    </>
  );
}
