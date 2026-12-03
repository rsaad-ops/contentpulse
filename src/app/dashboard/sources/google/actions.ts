"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { deleteIntegration, getIntegrationSecret, markIntegration, updateIntegrationConfig } from "@/lib/integrations";
import { getGoogleAccessToken, revokeGoogleToken } from "@/lib/services/google-oauth";
import { getTopPages } from "@/lib/services/google-analytics";
import { findOpportunities, getQueries } from "@/lib/services/search-console";
import { ExternalApiError } from "@/lib/services/http";
import { createClient } from "@/lib/supabase/server";

const PATH = "/dashboard/sources/google";

const selection = z.object({
  ga4PropertyId: z.string().regex(/^properties\/\d+$/).nullable(),
  ga4PropertyName: z.string().max(200).nullable(),
  gscSiteUrl: z.string().max(500).nullable(),
});

export async function saveGoogleSelection(input: unknown) {
  const owner = await requireOwner();
  const parsed = selection.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid selection." };
  try {
    await updateIntegrationConfig(owner.id, "google", parsed.data);
  } catch {
    return { ok: false, message: "Could not save. Is Google still connected?" };
  }
  revalidatePath(PATH);
  return { ok: true, message: "Saved." };
}

export type GoogleSample = {
  ok: boolean;
  message: string;
  pages?: { path: string; title: string; views: number }[];
  queries?: { query: string; impressions: number; ctr: number; position: number }[];
};

/** Pulls a small sample from GA4 and Search Console to prove the connection works. */
export async function testGoogle(): Promise<GoogleSample> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data } = await supabase.from("integrations").select("config").eq("type", "google").maybeSingle();
  const config = (data?.config ?? {}) as { ga4PropertyId?: string | null; gscSiteUrl?: string | null };
  if (!config.ga4PropertyId && !config.gscSiteUrl) {
    return { ok: false, message: "Pick a GA4 property and/or a Search Console site first." };
  }
  try {
    const token = await getGoogleAccessToken(owner.id);
    const [pages, queries] = await Promise.all([
      config.ga4PropertyId ? getTopPages(token, config.ga4PropertyId, 90, 5) : Promise.resolve([]),
      config.gscSiteUrl ? getQueries(token, config.gscSiteUrl).then((rows) => findOpportunities(rows, 5)) : Promise.resolve([]),
    ]);
    await markIntegration(owner.id, "google", null);
    revalidatePath(PATH);
    return { ok: true, message: "Google data is coming through.", pages, queries };
  } catch (e) {
    const message = e instanceof ExternalApiError ? e.message : "Something went wrong talking to Google.";
    await markIntegration(owner.id, "google", message);
    revalidatePath(PATH);
    return { ok: false, message };
  }
}

export async function disconnectGoogle() {
  const owner = await requireOwner();
  const token = await getIntegrationSecret(owner.id, "google").catch(() => null);
  if (token) await revokeGoogleToken(token);
  await deleteIntegration(owner.id, "google");
  revalidatePath(PATH);
  return { ok: true, message: "Google disconnected." };
}
