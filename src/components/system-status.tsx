import { CheckCircle2, CircleAlert } from "lucide-react";
import {
  anthropicEnv,
  encryptionEnv,
  firecrawlEnv,
  googleEnv,
  inngestConfigured,
  isConfigured,
  serpapiEnv,
} from "@/lib/env";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Item = { label: string; ok: boolean; hint: string };

/** Shows which services are set up, from the presence of their settings only. Never shows a key. */
export function SystemStatus({
  googleConnected,
  wordpressConnected,
  briefReady,
}: {
  googleConnected: boolean;
  wordpressConnected: boolean;
  briefReady: boolean;
}) {
  const server: Item[] = [
    { label: "Database & login (Supabase)", ok: true, hint: "" },
    { label: "Credential encryption", ok: isConfigured(encryptionEnv), hint: "ENCRYPTION_KEY — setup guide D2" },
    { label: "AI writer (Anthropic)", ok: isConfigured(anthropicEnv), hint: "ANTHROPIC_API_KEY — setup guide D3" },
    { label: "Website reader (Firecrawl)", ok: isConfigured(firecrawlEnv), hint: "FIRECRAWL_API_KEY — setup guide D4" },
    { label: "Background jobs (Inngest)", ok: inngestConfigured(), hint: "INNGEST_EVENT_KEY + INNGEST_SIGNING_KEY — setup guide D5" },
    { label: "Google Trends (SerpApi)", ok: isConfigured(serpapiEnv), hint: "SERPAPI_API_KEY — setup guide D7" },
    { label: "Google sign-in app", ok: isConfigured(googleEnv), hint: "GOOGLE_CLIENT_ID / SECRET / REDIRECT_URI — setup guide D6" },
  ];
  const app: Item[] = [
    { label: "Google connected", ok: googleConnected, hint: "Sources → Google" },
    { label: "WordPress connected", ok: wordpressConnected, hint: "Sources → WordPress" },
    { label: "Context Brief built", ok: briefReady, hint: "Add sources, documents and settings" },
  ];

  const Row = ({ item }: { item: Item }) => (
    <li className="flex items-start gap-2 text-sm">
      {item.ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Set up" />
      ) : (
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not set up" />
      )}
      <span>
        {item.label}
        {!item.ok && item.hint ? <span className="block text-xs text-muted-foreground">{item.hint}</span> : null}
      </span>
    </li>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>System status</CardTitle>
        <CardDescription>What&apos;s set up. Keys are never shown.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Server settings (Netlify)</h3>
          <ul className="flex flex-col gap-2">{server.map((i) => <Row key={i.label} item={i} />)}</ul>
        </div>
        <div>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">In the app</h3>
          <ul className="flex flex-col gap-2">{app.map((i) => <Row key={i.label} item={i} />)}</ul>
        </div>
      </CardContent>
    </Card>
  );
}
