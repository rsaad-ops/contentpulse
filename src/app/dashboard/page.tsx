import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Overview · ContentPulse AI" };

export default async function OverviewPage() {
  const owner = await requireOwner();
  const supabase = await createClient();
  const limit = serverEnv().MONTHLY_GENERATION_LIMIT;

  const [{ data: used }, { data: settings }] = await Promise.all([
    supabase.rpc("blogs_generated_this_month", { p_user_id: owner.id }),
    supabase.from("settings").select("niche, updated_at").maybeSingle(),
  ]);

  const usedCount = used ?? 0;
  const remaining = Math.max(limit - usedCount, 0);

  return (
    <>
      <PageHeader title="Overview" description="Your content engine at a glance." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Posts generated this month</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {usedCount} / {limit}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {remaining} remaining. Resets on the 1st of each month.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Brand settings</CardDescription>
            <CardTitle className="text-lg">
              {settings?.niche ? settings.niche : "Not set up yet"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/dashboard/settings" className={buttonVariants({ variant: "outline", size: "sm" })}>
              {settings ? "Edit settings" : "Set up your brand"}
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
