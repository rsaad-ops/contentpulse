"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { ContextBrief } from "@/lib/ai/schemas";
import { rebuildContext } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1 text-sm font-medium">{title}</h3>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function ContextBriefCard({ brief, updatedAt }: { brief: ContextBrief | null; updatedAt: string | null }) {
  const [pending, startTransition] = useTransition();

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Context Brief</CardTitle>
          <CardDescription>
            The AI&apos;s summary of your brand, audience, sources and existing topics. It&apos;s rebuilt automatically
            when you change settings, documents or sources.
            {updatedAt ? ` Last updated ${new Date(updatedAt).toLocaleString("en-CA")}.` : ""}
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await rebuildContext();
              if (r.ok) toast.success(r.message);
              else toast.error(r.message);
            })
          }
        >
          <RefreshCw /> Rebuild
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!brief ? (
          <p className="text-sm text-muted-foreground">
            Not built yet. Save your settings, add sources or upload brand documents and it will appear here.
          </p>
        ) : (
          <>
            <p className="text-sm">{brief.companySummary}</p>
            <List title="Offerings" items={brief.offerings} />
            {brief.audiencePersonas.length > 0 ? (
              <div>
                <h3 className="mb-1 text-sm font-medium">Audience personas</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {brief.audiencePersonas.map((p, i) => (
                    <li key={i}>
                      <span className="font-medium text-foreground">{p.name}</span>
                      {p.pains.length ? ` — pains: ${p.pains.join("; ")}` : ""}
                      {p.goals.length ? ` — goals: ${p.goals.join("; ")}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <List title="Tone" items={brief.voice.tone} />
            <List title="Do" items={brief.voice.doList} />
            <List title="Don't" items={brief.voice.dontList} />
            <List title="Competitor angles" items={brief.competitorsAngles} />
            <List title="Industry themes" items={brief.industryThemes ?? []} />
            <List title="Topics already covered" items={brief.existingTopics} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
