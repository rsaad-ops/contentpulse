"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { deleteIntegration, getIntegrationSecret, markIntegration, saveIntegration } from "@/lib/integrations";
import { UnsafeUrlError } from "@/lib/net/public-url";
import { ExternalApiError } from "@/lib/services/http";
import { normalizeWpBase, testWordPress } from "@/lib/services/wordpress";
import { createClient } from "@/lib/supabase/server";

const PATH = "/dashboard/sources/wordpress";
export type WpState = { ok: boolean; message: string } | null;

const input = z.object({
  siteUrl: z.string().trim().min(4).max(300),
  username: z.string().trim().min(1).max(100),
  appPassword: z.string().trim().min(16, "That doesn't look like an application password.").max(100),
});

function friendly(e: unknown): string {
  if (e instanceof UnsafeUrlError || e instanceof ExternalApiError) return e.message;
  console.error("WordPress connection failed", e);
  return "Something went wrong. Please try again.";
}

export async function connectWordPress(_prev: WpState, formData: FormData): Promise<WpState> {
  const owner = await requireOwner();
  const parsed = input.safeParse({
    siteUrl: formData.get("siteUrl"),
    username: formData.get("username"),
    appPassword: formData.get("appPassword"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please fill in all fields." };

  let siteUrl: string;
  try {
    siteUrl = normalizeWpBase(parsed.data.siteUrl);
  } catch {
    return { ok: false, message: "That doesn't look like a valid web address." };
  }
  const creds = { siteUrl, username: parsed.data.username, appPassword: parsed.data.appPassword };
  try {
    const me = await testWordPress(creds);
    await saveIntegration(owner.id, "wordpress", { siteUrl, username: creds.username, displayName: me.name }, creds.appPassword);
  } catch (e) {
    return { ok: false, message: friendly(e) };
  }
  revalidatePath(PATH);
  return { ok: true, message: "Connected to WordPress." };
}

export async function retestWordPress(): Promise<{ ok: boolean; message: string }> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data } = await supabase.from("integrations").select("config").eq("type", "wordpress").maybeSingle();
  const config = (data?.config ?? {}) as { siteUrl?: string; username?: string };
  const appPassword = await getIntegrationSecret(owner.id, "wordpress").catch(() => null);
  if (!config.siteUrl || !config.username || !appPassword) return { ok: false, message: "WordPress isn't connected." };
  try {
    await testWordPress({ siteUrl: config.siteUrl, username: config.username, appPassword });
    await markIntegration(owner.id, "wordpress", null);
    revalidatePath(PATH);
    return { ok: true, message: "WordPress connection works." };
  } catch (e) {
    const message = friendly(e);
    await markIntegration(owner.id, "wordpress", message);
    revalidatePath(PATH);
    return { ok: false, message };
  }
}

export async function disconnectWordPress(): Promise<{ ok: boolean; message: string }> {
  const owner = await requireOwner();
  await deleteIntegration(owner.id, "wordpress");
  revalidatePath(PATH);
  return { ok: true, message: "WordPress disconnected. You can also revoke the application password in WordPress." };
}
