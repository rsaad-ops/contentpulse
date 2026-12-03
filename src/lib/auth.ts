import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";

export type Owner = { id: string; email: string };

/**
 * Data-access guard: call at the top of every private page, Server Action
 * and Route Handler. Verifies the session server-side AND that the
 * logged-in email is OWNER_EMAIL. Anyone else is signed out.
 */
export async function requireOwner(): Promise<Owner> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) {
    redirect("/login");
  }

  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (email !== serverEnv().OWNER_EMAIL) {
    await supabase.auth.signOut();
    redirect("/login?error=not-owner");
  }

  return { id: claims.sub, email };
}
