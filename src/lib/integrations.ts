import "server-only";
import type { Json } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt, encrypt } from "@/lib/crypto";

type IntegrationType = "google" | "wordpress";

/**
 * Integration credentials live in `integration_secrets`, which has no RLS policies:
 * only the service-role (admin) client can read or write it, and values are
 * AES-256-GCM encrypted. Nothing here is ever sent to the browser.
 */
export async function saveIntegration(
  userId: string,
  type: IntegrationType,
  config: Record<string, Json>,
  secret: string | null,
): Promise<void> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("integrations")
    .upsert(
      {
        user_id: userId,
        type,
        status: "connected",
        config,
        last_checked_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: "user_id,type" },
    )
    .select("id")
    .single();
  if (error) throw new Error(`Saving the ${type} connection failed: ${error.message}`);
  if (secret !== null) {
    const { error: secretError } = await db
      .from("integration_secrets")
      .upsert(
        { integration_id: data.id, user_id: userId, encrypted_secret: encrypt(secret) },
        { onConflict: "integration_id" },
      );
    if (secretError) throw new Error(`Saving the ${type} credential failed: ${secretError.message}`);
  }
}

export async function updateIntegrationConfig(userId: string, type: IntegrationType, patch: Record<string, Json>) {
  const db = createAdminClient();
  const { data } = await db.from("integrations").select("config").eq("user_id", userId).eq("type", type).maybeSingle();
  if (!data) throw new Error("Not connected.");
  const config = { ...((data.config as Record<string, Json>) ?? {}), ...patch };
  const { error } = await db.from("integrations").update({ config }).eq("user_id", userId).eq("type", type);
  if (error) throw new Error("Could not save the selection.");
}

export async function getIntegrationSecret(userId: string, type: IntegrationType): Promise<string | null> {
  const db = createAdminClient();
  const { data } = await db
    .from("integrations")
    .select("id, integration_secrets(encrypted_secret)")
    .eq("user_id", userId)
    .eq("type", type)
    .maybeSingle();
  const row = data?.integration_secrets as { encrypted_secret: string } | { encrypted_secret: string }[] | null | undefined;
  const enc = Array.isArray(row) ? row[0]?.encrypted_secret : row?.encrypted_secret;
  return enc ? decrypt(enc) : null;
}

export async function markIntegration(userId: string, type: IntegrationType, error: string | null) {
  await createAdminClient()
    .from("integrations")
    .update({
      status: error ? "error" : "connected",
      last_error: error,
      last_checked_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("type", type);
}

export async function deleteIntegration(userId: string, type: IntegrationType) {
  // integration_secrets rows cascade.
  await createAdminClient().from("integrations").delete().eq("user_id", userId).eq("type", type);
}
