"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { topicOptionState, type TopicCount } from "@/lib/generation/text";
import { startGeneration } from "./actions";
import { Button } from "@/components/ui/button";

type LangChoice = "en" | "fr" | "both";
const LANG_LABELS: Record<LangChoice, string> = { en: "English", fr: "French", both: "Both" };

export function GenerateForm({
  remaining,
  defaultLanguage,
  blockedReason,
}: {
  remaining: number;
  defaultLanguage: LangChoice;
  blockedReason: string | null;
}) {
  const [lang, setLang] = useState<LangChoice>(defaultLanguage);
  const langCount = lang === "both" ? 2 : 1;
  const options = topicOptionState(remaining, langCount);
  const firstAllowed = options.find((o) => o.allowed)?.count ?? null;
  const [count, setCount] = useState<TopicCount | null>(firstAllowed);
  const [pending, startTransition] = useTransition();

  const selected = options.find((o) => o.count === count && o.allowed) ?? null;

  function chooseLang(next: LangChoice) {
    setLang(next);
    const opts = topicOptionState(remaining, next === "both" ? 2 : 1);
    if (!opts.find((o) => o.count === count)?.allowed) setCount(opts.find((o) => o.allowed)?.count ?? null);
  }

  function submit() {
    if (!selected) return;
    startTransition(async () => {
      const r = await startGeneration({ count: selected.count, languages: lang === "both" ? ["en", "fr"] : [lang] });
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Language</legend>
        <div className="inline-flex w-full rounded-lg border p-1 sm:w-auto" role="radiogroup">
          {(Object.keys(LANG_LABELS) as LangChoice[]).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => chooseLang(l)}
              className={cn(
                "flex-1 rounded-md px-4 py-1.5 text-sm transition-colors sm:flex-none",
                lang === l ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
        {lang === "both" ? (
          <p className="text-xs text-muted-foreground">
            Each topic is written natively in English and in French (not translated): 2 posts per topic.
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">How many blogs do you want to generate?</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup">
          {options.map((o) => (
            <button
              key={o.count}
              type="button"
              role="radio"
              aria-checked={count === o.count}
              disabled={!o.allowed}
              onClick={() => setCount(o.count)}
              title={o.allowed ? undefined : `${o.posts} posts — you have ${remaining} left this month`}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl border p-4 text-center transition-colors",
                "disabled:cursor-not-allowed disabled:opacity-40",
                count === o.count && o.allowed ? "border-primary ring-2 ring-primary/30" : "hover:bg-muted/50",
              )}
            >
              <span className="text-3xl font-semibold tabular-nums">{o.count}</span>
              <span className="text-xs text-muted-foreground">
                {o.count === 1 ? "topic" : "topics"}
                {langCount === 2 ? ` · ${o.posts} posts` : ""}
              </span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {remaining === 0
            ? "You've used all your posts for this month. The count resets on the 1st."
            : `${remaining} post${remaining > 1 ? "s" : ""} left this month.` +
              (options.some((o) => !o.allowed) ? " Greyed-out options would go over your monthly cap." : "")}
        </p>
      </fieldset>

      {blockedReason ? (
        <p role="alert" className="text-sm text-destructive">
          {blockedReason}
        </p>
      ) : null}
      <Button onClick={submit} disabled={pending || !selected || Boolean(blockedReason)} className="self-start">
        <Sparkles /> {pending ? "Starting…" : selected ? `Generate ${selected.posts} post${selected.posts > 1 ? "s" : ""}` : "Generate"}
      </Button>
    </div>
  );
}
