"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { anthropicEnv, inngestConfigured, isConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { monthlyUsage } from "@/lib/generation/cap";
import { TOPIC_OPTIONS } from "@/lib/generation/text";
import { sendEvents } from "@/inngest/send";
import { batchCancelRequested, batchGenerateRequested } from "@/inngest/events";

export type ActionResult = { ok: boolean; message: string };

const input = z.object({
  count: z.union(TOPIC_OPTIONS.map((n) => z.literal(n))),
  languages: z.array(z.enum(["en", "fr"])).min(1).max(2),
});

/** Starts a generation batch after checking setup, running jobs and the monthly cap. */
export async function startGeneration(raw: unknown): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Invalid choice." };
  const { count } = parsed.data;
  const languages = [...new Set(parsed.data.languages)].sort() as ("en" | "fr")[];

  if (!isConfigured(anthropicEnv)) return { ok: false, message: "The AI isn't set up yet (ANTHROPIC_API_KEY in Netlify)." };
  if (!inngestConfigured()) return { ok: false, message: "Background processing isn't set up yet (Inngest keys in Netlify)." };

  const supabase = await createClient();
  const { data: active } = await supabase.from("generation_jobs").select("id").in("status", ["queued", "running"]).limit(1);
  if (active?.length) return { ok: false, message: "A batch is already running. Wait for it to finish (or cancel it)." };

  const usage = await monthlyUsage(supabase, owner.id);
  const posts = count * languages.length;
  if (posts > usage.remaining) {
    return {
      ok: false,
      message: `That's ${posts} post${posts > 1 ? "s" : ""}, but you have ${usage.remaining} left this month.`,
    };
  }

  const { data: job, error } = await supabase
    .from("generation_jobs")
    .insert({ user_id: owner.id, requested_count: count, languages, current_step: "Waiting to start" })
    .select("id")
    .single();
  if (error) {
    console.error("startGeneration insert failed", error);
    return { ok: false, message: "Could not start. Please try again." };
  }

  const sent = await sendEvents(batchGenerateRequested.create({ jobId: job.id, userId: owner.id }));
  if (!sent) {
    await supabase.from("generation_jobs").update({ status: "failed", error: "Could not reach Inngest." }).eq("id", job.id);
    revalidatePath("/dashboard/generate");
    return { ok: false, message: "Couldn't reach the background service (Inngest). Check its keys in Netlify." };
  }
  revalidatePath("/dashboard/generate");
  return { ok: true, message: "Started! This usually takes 3–10 minutes." };
}

/** Stops a running batch; posts not yet written are marked failed and don't count toward the cap. */
export async function cancelGeneration(jobId: string): Promise<ActionResult> {
  const owner = await requireOwner();
  if (!z.uuid().safeParse(jobId).success) return { ok: false, message: "Invalid batch." };
  const supabase = await createClient();
  const { data: job } = await supabase.from("generation_jobs").select("id, status").eq("id", jobId).maybeSingle();
  if (!job || !["queued", "running"].includes(job.status)) return { ok: false, message: "That batch isn't running." };

  await sendEvents(batchCancelRequested.create({ jobId, userId: owner.id }));
  const db = createAdminClient();
  await db
    .from("generation_jobs")
    .update({ status: "cancelled", current_step: "Cancelled", finished_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("user_id", owner.id);
  await db
    .from("blog_drafts")
    .update({ status: "failed", error: "Cancelled before it was written." })
    .eq("job_id", jobId)
    .eq("user_id", owner.id)
    .eq("status", "generating");
  revalidatePath("/dashboard/generate");
  return { ok: true, message: "Batch cancelled. Posts already written are kept." };
}
