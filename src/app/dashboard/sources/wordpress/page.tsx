import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isConfigured, encryptionEnv } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WordPressConnected, WordPressForm } from "./wordpress-form";

export const metadata = { title: "WordPress · ContentPulse AI" };

export default async function WordPressPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data: integration } = await supabase
    .from("integrations")
    .select("status, config, last_error, last_checked_at")
    .eq("type", "wordpress")
    .maybeSingle();
  const config = (integration?.config ?? {}) as { siteUrl?: string; username?: string; displayName?: string };
  const healthy = integration?.status === "connected";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>WordPress</CardTitle>
          <Badge variant={healthy ? "default" : "secondary"}>
            {!integration ? "Not connected" : healthy ? "Connected" : "Needs attention"}
          </Badge>
        </div>
        <CardDescription>
          Approved posts are sent here as <strong>drafts</strong>, one click per post. Nothing is ever published
          automatically: you publish from WordPress.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {!isConfigured(encryptionEnv) ? (
          <p role="alert" className="text-sm text-destructive">
            ENCRYPTION_KEY isn&apos;t set on the server, so credentials can&apos;t be stored yet. See docs/SETUP.md.
          </p>
        ) : null}
        {integration ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Connected to <span className="font-medium text-foreground">{config.siteUrl}</span> as {config.displayName ?? config.username}.
              {integration.last_checked_at ? ` Last checked ${new Date(integration.last_checked_at).toLocaleString("en-CA")}.` : ""}
            </p>
            {integration.last_error ? (
              <p role="alert" className="text-sm text-destructive">
                {integration.last_error}
              </p>
            ) : null}
            <WordPressConnected />
          </div>
        ) : null}
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{integration ? "Update credentials" : "Connect your site"}</h3>
          <WordPressForm defaults={{ siteUrl: config.siteUrl ?? "", username: config.username ?? "" }} />
        </div>
      </CardContent>
    </Card>
  );
}
