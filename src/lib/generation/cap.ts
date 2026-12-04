import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Posts used and remaining this month. Drafts count (except failed); so do posts still being written. */
export async function monthlyUsage(supabase: Supabase, userId: string) {
  const limit = serverEnv().MONTHLY_GENERATION_LIMIT;
  const { data: used } = await supabase.rpc("blogs_generated_this_month", { p_user_id: userId });
  const usedCount = used ?? 0;
  return { limit, used: usedCount, remaining: Math.max(limit - usedCount, 0) };
}
