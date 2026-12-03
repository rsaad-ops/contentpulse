"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { settingsSchema, type SettingsFieldErrors } from "@/lib/settings-schema";
import { sendEvents } from "@/inngest/send";
import { contextBuildRequested } from "@/inngest/events";

export type SaveSettingsState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: SettingsFieldErrors;
  savedAt?: number;
};

const emptyToNull = (v: string | undefined) => (v && v.length > 0 ? v : null);

export async function saveSettings(
  _prev: SaveSettingsState,
  formData: FormData,
): Promise<SaveSettingsState> {
  const owner = await requireOwner();

  const parsed = settingsSchema.safeParse({
    company_name: formData.get("company_name") ?? undefined,
    niche: formData.get("niche") ?? "",
    seed_keywords: formData.get("seed_keywords") ?? "",
    geo: String(formData.get("geo") ?? "").toUpperCase(),
    languages: formData.getAll("languages"),
    brand_guidelines: formData.get("brand_guidelines") ?? undefined,
    tone_of_voice: formData.get("tone_of_voice") ?? undefined,
    target_audience: formData.get("target_audience") ?? undefined,
    target_word_min: formData.get("target_word_min"),
    target_word_max: formData.get("target_word_max"),
  });

  if (!parsed.success) {
    const fieldErrors: SettingsFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof SettingsFieldErrors | undefined;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  const s = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert(
    {
      user_id: owner.id,
      company_name: emptyToNull(s.company_name),
      niche: s.niche,
      seed_keywords: s.seed_keywords,
      geo: s.geo,
      languages: s.languages,
      brand_guidelines: emptyToNull(s.brand_guidelines),
      tone_of_voice: emptyToNull(s.tone_of_voice),
      target_audience: emptyToNull(s.target_audience),
      target_word_min: s.target_word_min,
      target_word_max: s.target_word_max,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("saveSettings failed", error);
    return { status: "error", message: "Could not save settings. Please try again." };
  }

  await sendEvents(contextBuildRequested.create({ userId: owner.id, reason: "settings saved" }));
  revalidatePath("/dashboard", "layout");
  return { status: "success", message: "Settings saved.", savedAt: Date.now() };
}

/** Manually queue a Context Brief rebuild. */
export async function rebuildContext(): Promise<{ ok: boolean; message: string }> {
  const owner = await requireOwner();
  const queued = await sendEvents(contextBuildRequested.create({ userId: owner.id, reason: "manual rebuild" }));
  return queued
    ? { ok: true, message: "Rebuilding in the background. It takes a few minutes; refresh later." }
    : { ok: false, message: "Background processing isn't set up yet (Inngest)." };
}
