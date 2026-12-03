"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { Ga4Property } from "@/lib/services/google-analytics";
import type { GscSite } from "@/lib/services/search-console";
import { disconnectGoogle, saveGoogleSelection, testGoogle, type GoogleSample } from "./actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

type Props = {
  properties: Ga4Property[];
  sites: GscSite[];
  selected: { ga4PropertyId: string | null; gscSiteUrl: string | null };
};

export function GooglePanel({ properties, sites, selected }: Props) {
  const [ga4, setGa4] = useState(selected.ga4PropertyId ?? "");
  const [gsc, setGsc] = useState(selected.gscSiteUrl ?? "");
  const [sample, setSample] = useState<GoogleSample | null>(null);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const prop = properties.find((p) => p.id === ga4);
      const r = await saveGoogleSelection({
        ga4PropertyId: ga4 || null,
        ga4PropertyName: prop ? prop.name : null,
        gscSiteUrl: gsc || null,
      });
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const test = () =>
    startTransition(async () => {
      const r = await testGoogle();
      setSample(r);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const changed = ga4 !== (selected.ga4PropertyId ?? "") || gsc !== (selected.gscSiteUrl ?? "");

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ga4">Google Analytics 4 property</Label>
          <Select id="ga4" value={ga4} onChange={(e) => setGa4(e.target.value)}>
            <option value="">— None —</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.account ? ` (${p.account})` : ""}
              </option>
            ))}
          </Select>
          {properties.length === 0 ? (
            <p className="text-xs text-muted-foreground">No GA4 properties found for this Google account.</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="gsc">Search Console site</Label>
          <Select id="gsc" value={gsc} onChange={(e) => setGsc(e.target.value)}>
            <option value="">— None —</option>
            {sites.map((s) => (
              <option key={s.url} value={s.url}>
                {s.url.replace(/^sc-domain:/, "Domain: ")}
              </option>
            ))}
          </Select>
          {sites.length === 0 ? (
            <p className="text-xs text-muted-foreground">No verified Search Console sites found.</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={pending || !changed}>
          Save selection
        </Button>
        <Button variant="outline" onClick={test} disabled={pending || changed}>
          Test with sample data
        </Button>
        <Button
          variant="ghost"
          className="text-destructive"
          disabled={pending}
          onClick={() => {
            if (!confirm("Disconnect Google? ContentPulse will stop using your Analytics and Search Console data.")) return;
            startTransition(async () => {
              const r = await disconnectGoogle();
              toast.success(r.message);
            });
          }}
        >
          Disconnect
        </Button>
      </div>

      {sample?.ok ? (
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <h3 className="mb-1 font-medium">Top pages (last 90 days)</h3>
            {sample.pages?.length ? (
              <ul className="space-y-1 text-muted-foreground">
                {sample.pages.map((p) => (
                  <li key={p.path} className="truncate">
                    {p.views.toLocaleString("en-CA")} views · {p.title || p.path}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No GA4 data (or no property selected).</p>
            )}
          </div>
          <div>
            <h3 className="mb-1 font-medium">Keyword opportunities</h3>
            {sample.queries?.length ? (
              <ul className="space-y-1 text-muted-foreground">
                {sample.queries.map((q) => (
                  <li key={q.query} className="truncate">
                    {q.query} · {q.impressions.toLocaleString("en-CA")} impressions · position {q.position.toFixed(1)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No opportunities found yet (or no site selected).</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
