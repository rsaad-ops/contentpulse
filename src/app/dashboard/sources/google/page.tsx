import { requireOwner } from "@/lib/auth";
import { googleEnv, isConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getGoogleAccessToken } from "@/lib/services/google-oauth";
import { listGa4Properties, type Ga4Property } from "@/lib/services/google-analytics";
import { listGscSites, type GscSite } from "@/lib/services/search-console";
import { ExternalApiError } from "@/lib/services/http";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GooglePanel } from "./google-panel";

export const metadata = { title: "Google · ContentPulse AI" };

const MESSAGES: Record<string, string> = {
  denied: "Google sign-in was cancelled.",
  state: "The sign-in link expired or was tampered with. Please try again.",
  "no-refresh-token": "Google didn't return a long-term token. Please try connecting again.",
  scopes: "Please tick both Analytics and Search Console on Google's consent screen.",
  exchange: "Couldn't finish connecting to Google. Please try again.",
  "not-configured": "Google isn't set up on the server yet (missing GOOGLE_CLIENT_ID / SECRET / REDIRECT_URI).",
};

export default async function GooglePage({ searchParams }: PageProps<"/dashboard/sources/google">) {
  const owner = await requireOwner();
  const sp = await searchParams;
  const errorKey = typeof sp.error === "string" ? sp.error : null;
  const justConnected = sp.connected === "1";

  const configured = isConfigured(googleEnv);
  const supabase = await createClient();
  const { data: integration } = await supabase
    .from("integrations")
    .select("status, config, last_error, last_checked_at")
    .eq("type", "google")
    .maybeSingle();
  const config = (integration?.config ?? {}) as {
    email?: string | null;
    ga4PropertyId?: string | null;
    gscSiteUrl?: string | null;
  };

  let properties: Ga4Property[] = [];
  let sites: GscSite[] = [];
  let loadError: string | null = null;
  if (integration && configured) {
    try {
      const token = await getGoogleAccessToken(owner.id);
      [properties, sites] = await Promise.all([listGa4Properties(token), listGscSites(token)]);
    } catch (e) {
      loadError = e instanceof ExternalApiError ? e.message : "Couldn't load your Google properties.";
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Google Analytics &amp; Search Console</CardTitle>
          {integration ? (
            <Badge variant={integration.status === "connected" && !loadError ? "default" : "secondary"}>
              {integration.status === "connected" && !loadError ? "Connected" : "Needs attention"}
            </Badge>
          ) : (
            <Badge variant="secondary">Not connected</Badge>
          )}
        </div>
        <CardDescription>
          Read-only access. ContentPulse uses your best-performing pages and the searches you almost rank for to pick
          better topics. It can never change anything in your Google accounts.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {errorKey ? (
          <p role="alert" className="text-sm text-destructive">
            {MESSAGES[errorKey] ?? "Something went wrong."}
          </p>
        ) : null}
        {justConnected ? <p className="text-sm text-success">Google connected. Now pick your property and site.</p> : null}

        {!configured ? (
          <p className="text-sm text-muted-foreground">
            The Google connection isn&apos;t set up on the server yet. See “Google Cloud” in docs/SETUP.md.
          </p>
        ) : !integration ? (
          <a href="/api/google/connect" className={buttonVariants({ className: "self-start" })}>
            Connect Google
          </a>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Connected{config.email ? ` as ${config.email}` : ""}.
              {integration.last_error ? ` Last problem: ${integration.last_error}` : ""}
            </p>
            {loadError ? (
              <div className="flex flex-col gap-3">
                <p role="alert" className="text-sm text-destructive">
                  {loadError}
                </p>
                <a href="/api/google/connect" className={buttonVariants({ variant: "outline", className: "self-start" })}>
                  Reconnect Google
                </a>
              </div>
            ) : (
              <GooglePanel
                properties={properties}
                sites={sites}
                selected={{ ga4PropertyId: config.ga4PropertyId ?? null, gscSiteUrl: config.gscSiteUrl ?? null }}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
