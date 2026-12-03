"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SOURCE_CATEGORIES } from "@/lib/sources/categories";
import { normalizeUrl } from "@/lib/sources/import";
import { sendEvents } from "@/inngest/send";
import { contextBuildRequested, sourceScrapeRequested } from "@/inngest/events";

export type ActionResult = { ok: boolean; message: string };

const NOT_QUEUED =
  " Background processing isn't set up yet, so reading will start once Inngest is connected (use “Read again”).";

const sourceInput = z.object({
  url: z.string().trim().min(1, "Enter a web address.").max(2000),
  category: z.enum(SOURCE_CATEGORIES, { error: "Choose a category." }),
  name: z.string().trim().max(200).nullish(),
  notes: z.string().trim().max(1000).nullish(),
});

export async function addSource(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = sourceInput.safeParse({
    url: formData.get("url"),
    category: formData.get("category"),
    name: formData.get("name"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };

  const url = normalizeUrl(parsed.data.url);
  if (!url) return { ok: false, message: "That doesn't look like a valid web address." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sources")
    .insert({
      user_id: owner.id,
      url,
      category: parsed.data.category,
      name: parsed.data.name || null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, message: "That website is already in your list." };
    console.error("addSource failed", error);
    return { ok: false, message: "Could not save the website. Please try again." };
  }

  const queued = await sendEvents(sourceScrapeRequested.create({ sourceId: data.id, userId: owner.id }));
  revalidatePath("/dashboard/sources");
  return { ok: true, message: queued ? "Added. Reading the website in the background…" : "Added." + NOT_QUEUED };
}

const importInput = z
  .array(
    z.object({
      url: z.string().max(2000),
      category: z.enum(SOURCE_CATEGORIES),
      name: z.string().max(200).nullable(),
      notes: z.string().max(1000).nullable(),
    }),
  )
  .min(1, "Nothing to import.")
  .max(500, "Import at most 500 websites at a time.");

export async function importSources(rows: unknown): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = importInput.safeParse(rows);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid data." };

  const supabase = await createClient();
  const { data: existing, error: loadError } = await supabase.from("sources").select("url");
  if (loadError) return { ok: false, message: "Could not check your existing websites. Please try again." };

  const seen = new Set((existing ?? []).map((s) => s.url));
  const toInsert = [];
  for (const row of parsed.data) {
    const url = normalizeUrl(row.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    toInsert.push({ user_id: owner.id, url, category: row.category, name: row.name, notes: row.notes });
  }
  if (toInsert.length === 0) return { ok: true, message: "Nothing new to import: every website is already in your list." };

  const { data: inserted, error } = await supabase.from("sources").insert(toInsert).select("id");
  if (error || !inserted) {
    console.error("importSources failed", error);
    return { ok: false, message: "Import failed. Nothing was saved. Please try again." };
  }

  const queued = await sendEvents(
    inserted.map((s) => sourceScrapeRequested.create({ sourceId: s.id, userId: owner.id })),
  );
  const skipped = parsed.data.length - inserted.length;
  revalidatePath("/dashboard/sources");
  return {
    ok: true,
    message:
      `Imported ${inserted.length} website${inserted.length === 1 ? "" : "s"}` +
      (skipped ? ` (${skipped} skipped as duplicates or invalid)` : "") +
      "." +
      (queued ? " Reading them in the background…" : NOT_QUEUED),
  };
}

const idInput = z.uuid();

export async function deleteSource(id: string): Promise<ActionResult> {
  const owner = await requireOwner();
  if (!idInput.safeParse(id).success) return { ok: false, message: "Invalid source." };
  const supabase = await createClient();
  const { error } = await supabase.from("sources").delete().eq("id", id);
  if (error) return { ok: false, message: "Could not delete. Please try again." };
  await sendEvents(contextBuildRequested.create({ userId: owner.id, reason: "source deleted" }));
  revalidatePath("/dashboard/sources");
  return { ok: true, message: "Removed." };
}

export async function rescrapeSource(id: string): Promise<ActionResult> {
  const owner = await requireOwner();
  if (!idInput.safeParse(id).success) return { ok: false, message: "Invalid source." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("sources")
    .update({ scrape_status: "pending", scrape_error: null })
    .eq("id", id);
  if (error) return { ok: false, message: "Could not restart. Please try again." };
  const queued = await sendEvents(sourceScrapeRequested.create({ sourceId: id, userId: owner.id }));
  revalidatePath("/dashboard/sources");
  return queued
    ? { ok: true, message: "Reading again in the background…" }
    : { ok: false, message: "Background processing isn't set up yet (Inngest)." };
}
