import { NonRetriableError } from "inngest";
import { inngest } from "../client";
import { brandDocExtractRequested, contextBuildRequested } from "../events";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractText, UnsupportedFileError } from "@/lib/parsing/extract-text";

/** Downloads an uploaded brand document, extracts its text, then triggers a Context Brief rebuild. */
export const extractBrandDoc = inngest.createFunction(
  {
    id: "extract-brand-doc",
    triggers: [brandDocExtractRequested],
    retries: 2,
    onFailure: async ({ event, error }) => {
      const { documentId } = event.data.event.data as { documentId: string };
      await createAdminClient()
        .from("brand_documents")
        .update({ status: "failed", error: error.message.slice(0, 500) })
        .eq("id", documentId);
    },
  },
  async ({ event, step }) => {
    const { documentId, userId } = event.data;

    const chars = await step.run("extract", async () => {
      const db = createAdminClient();
      const { data: doc } = await db
        .from("brand_documents")
        .select("storage_path, file_name")
        .eq("id", documentId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!doc) throw new NonRetriableError("Document no longer exists.");
      await db.from("brand_documents").update({ status: "processing", error: null }).eq("id", documentId);

      const { data: blob, error } = await db.storage.from("brand-docs").download(doc.storage_path);
      if (error || !blob) throw new Error("Could not download the file from storage.");

      let text: string;
      try {
        text = await extractText(new Uint8Array(await blob.arrayBuffer()), doc.file_name);
      } catch (e) {
        if (e instanceof UnsupportedFileError) throw new NonRetriableError(e.message);
        throw e;
      }
      if (!text.trim()) throw new NonRetriableError("No text could be read from this file.");

      await db
        .from("brand_documents")
        .update({ extracted_text: text, status: "done", error: null })
        .eq("id", documentId);
      return text.length;
    });

    await step.sendEvent("rebuild-context", contextBuildRequested.create({ userId, reason: "brand document read" }));
    return { ok: true, chars };
  },
);
