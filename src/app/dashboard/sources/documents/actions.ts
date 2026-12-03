"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BRAND_DOC_KINDS, BRAND_DOC_MAX_BYTES } from "@/lib/brand-docs";
import { sendEvents } from "@/inngest/send";
import { brandDocExtractRequested, contextBuildRequested } from "@/inngest/events";

export type ActionResult = { ok: boolean; message: string };

const registerInput = z.object({
  storagePath: z.string().min(1).max(300),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().max(200).nullable(),
  sizeBytes: z.number().int().positive().max(BRAND_DOC_MAX_BYTES),
  kind: z.enum(BRAND_DOC_KINDS),
});

/** Called after the browser uploaded the file to Storage; records it and queues text extraction. */
export async function registerBrandDocument(input: unknown): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = registerInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid upload details." };
  const d = parsed.data;
  if (!d.storagePath.startsWith(`${owner.id}/`)) return { ok: false, message: "Invalid upload location." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brand_documents")
    .insert({
      user_id: owner.id,
      storage_path: d.storagePath,
      file_name: d.fileName,
      mime_type: d.mimeType,
      size_bytes: d.sizeBytes,
      kind: d.kind,
    })
    .select("id")
    .single();
  if (error) {
    console.error("registerBrandDocument failed", error);
    return { ok: false, message: "Uploaded, but could not save the document record. Please try again." };
  }

  const queued = await sendEvents(brandDocExtractRequested.create({ documentId: data.id, userId: owner.id }));
  revalidatePath("/dashboard/sources/documents");
  return {
    ok: true,
    message: queued
      ? "Uploaded. Reading the document in the background…"
      : "Uploaded. Reading will start once background processing (Inngest) is connected.",
  };
}

export async function deleteBrandDocument(id: string): Promise<ActionResult> {
  const owner = await requireOwner();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid document." };
  const supabase = await createClient();
  const { data: doc } = await supabase.from("brand_documents").select("storage_path").eq("id", id).maybeSingle();
  if (!doc) return { ok: false, message: "Document not found." };

  await supabase.storage.from("brand-docs").remove([doc.storage_path]);
  const { error } = await supabase.from("brand_documents").delete().eq("id", id);
  if (error) return { ok: false, message: "Could not delete. Please try again." };

  await sendEvents(contextBuildRequested.create({ userId: owner.id, reason: "brand document deleted" }));
  revalidatePath("/dashboard/sources/documents");
  return { ok: true, message: "Document removed." };
}

export async function retryBrandDocument(id: string): Promise<ActionResult> {
  const owner = await requireOwner();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid document." };
  const supabase = await createClient();
  const { error } = await supabase.from("brand_documents").update({ status: "pending", error: null }).eq("id", id);
  if (error) return { ok: false, message: "Could not restart. Please try again." };
  const queued = await sendEvents(brandDocExtractRequested.create({ documentId: id, userId: owner.id }));
  revalidatePath("/dashboard/sources/documents");
  return queued
    ? { ok: true, message: "Reading again in the background…" }
    : { ok: false, message: "Background processing isn't set up yet (Inngest)." };
}
