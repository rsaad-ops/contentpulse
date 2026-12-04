import type { Enums } from "@/types/database";

export const DRAFT_STATUS_LABELS: Record<Enums<"draft_status">, string> = {
  generating: "Writing…",
  pending_approval: "Ready for review",
  approved: "Approved",
  rejected: "Rejected",
  pushed_to_wp: "Sent to WordPress",
  failed: "Failed",
};

export const TREND_LABELS: Record<Enums<"trend_source_type">, string> = {
  google_trends: "Google Trends",
  industry: "Industry news",
  gsc: "Search Console",
};
