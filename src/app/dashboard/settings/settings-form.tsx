"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { saveSettings, type SaveSettingsState } from "./actions";
import type { SettingsRow } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Props = { initial: SettingsRow | null };

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null;
}

export function SettingsForm({ initial }: Props) {
  const [state, formAction, pending] = useActionState<SaveSettingsState, FormData>(saveSettings, {
    status: "idle",
  });
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.status === "success") toast.success(state.message ?? "Saved.");
    if (state.status === "error" && state.message) toast.error(state.message);
  }, [state]);

  const languages = initial?.languages ?? ["en", "fr"];

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Business & market</CardTitle>
          <CardDescription>Used to find trends and pick topics.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="company_name">Company name</Label>
            <Input id="company_name" name="company_name" defaultValue={initial?.company_name ?? ""} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="niche">Niche *</Label>
            <Input
              id="niche"
              name="niche"
              required
              placeholder="B2B marketing"
              defaultValue={initial?.niche ?? "B2B marketing"}
              aria-invalid={Boolean(errors.niche)}
            />
            <FieldError message={errors.niche} />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="seed_keywords">Seed keywords *</Label>
            <Textarea
              id="seed_keywords"
              name="seed_keywords"
              className="min-h-20"
              placeholder="B2B marketing, demand generation, account-based marketing, marketing B2B"
              defaultValue={initial?.seed_keywords?.join(", ") ?? ""}
              aria-invalid={Boolean(errors.seed_keywords)}
            />
            <p className="text-xs text-muted-foreground">
              Separate with commas or new lines. Include French terms if you write in French.
            </p>
            <FieldError message={errors.seed_keywords} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="geo">Country code</Label>
            <Input
              id="geo"
              name="geo"
              maxLength={2}
              defaultValue={initial?.geo ?? "CA"}
              aria-invalid={Boolean(errors.geo)}
            />
            <FieldError message={errors.geo} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Languages</legend>
            <div className="flex gap-4">
              {(
                [
                  ["en", "English"],
                  ["fr", "French"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="languages"
                    value={value}
                    defaultChecked={languages.includes(value)}
                    className="size-4 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
            <FieldError message={errors.languages} />
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Brand voice & audience</CardTitle>
          <CardDescription>
            Paste or summarize your guidelines. You can also upload documents in Phase 3.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="brand_guidelines">Brand guidelines</Label>
            <Textarea
              id="brand_guidelines"
              name="brand_guidelines"
              placeholder="What the company does, key messages, words to use or avoid…"
              defaultValue={initial?.brand_guidelines ?? ""}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tone_of_voice">Tone of voice</Label>
            <Textarea
              id="tone_of_voice"
              name="tone_of_voice"
              placeholder="e.g. Confident, practical, no jargon. Short paragraphs. Canadian spelling."
              defaultValue={initial?.tone_of_voice ?? ""}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="target_audience">Target audience</Label>
            <Textarea
              id="target_audience"
              name="target_audience"
              placeholder="e.g. Marketing directors at Canadian B2B companies with 50–500 employees…"
              defaultValue={initial?.target_audience ?? ""}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Post length</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="target_word_min">Minimum words</Label>
            <Input
              id="target_word_min"
              name="target_word_min"
              type="number"
              min={300}
              defaultValue={initial?.target_word_min ?? 1200}
              aria-invalid={Boolean(errors.target_word_min)}
            />
            <FieldError message={errors.target_word_min} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="target_word_max">Maximum words</Label>
            <Input
              id="target_word_max"
              name="target_word_max"
              type="number"
              min={300}
              defaultValue={initial?.target_word_max ?? 1800}
              aria-invalid={Boolean(errors.target_word_max)}
            />
            <FieldError message={errors.target_word_max} />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        {initial?.updated_at ? (
          <span className="text-xs text-muted-foreground">
            Last saved {new Date(initial.updated_at).toLocaleString("en-CA")}
          </span>
        ) : null}
      </div>
    </form>
  );
}
