import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { saveIntegration } from "@/lib/integrations";
import { exchangeGoogleCode, GOOGLE_SCOPES } from "@/lib/services/google-oauth";

const STATE_COOKIE = "cp_google_oauth_state";
const BACK = "/dashboard/sources/google";

function sameState(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Google redirects here after consent. Verifies state, stores the encrypted refresh token. */
export async function GET(request: NextRequest) {
  const owner = await requireOwner();
  const params = request.nextUrl.searchParams;
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  jar.delete({ name: STATE_COOKIE, path: "/api/google" });

  if (params.get("error")) redirect(`${BACK}?error=denied`);
  const state = params.get("state");
  const code = params.get("code");
  if (!expected || !state || !code || !sameState(state, expected)) redirect(`${BACK}?error=state`);

  let outcome = "connected=1";
  try {
    const { refreshToken, scope, email } = await exchangeGoogleCode(code);
    const granted = scope.split(" ");
    const missing = GOOGLE_SCOPES.filter((s) => s.startsWith("https://") && !granted.includes(s));
    if (!refreshToken) outcome = "error=no-refresh-token";
    else if (missing.length) outcome = "error=scopes";
    else await saveIntegration(owner.id, "google", { email, scopes: granted }, refreshToken);
  } catch (e) {
    console.error("Google OAuth callback failed", e);
    outcome = "error=exchange";
  }
  redirect(`${BACK}?${outcome}`);
}
