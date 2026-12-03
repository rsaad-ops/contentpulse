import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { MissingConfigError } from "@/lib/env";
import { buildGoogleAuthUrl } from "@/lib/services/google-oauth";

const STATE_COOKIE = "cp_google_oauth_state";

/** Starts "Connect Google": sets a one-time state cookie, then sends you to Google's consent screen. */
export async function GET() {
  await requireOwner();
  const state = randomBytes(24).toString("base64url");
  let url: string;
  try {
    url = buildGoogleAuthUrl(state);
  } catch (e) {
    if (e instanceof MissingConfigError) redirect("/dashboard/sources/google?error=not-configured");
    throw e;
  }
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google",
    maxAge: 600,
  });
  redirect(url);
}
