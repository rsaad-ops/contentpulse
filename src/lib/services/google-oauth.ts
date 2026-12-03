import "server-only";
import { googleEnv } from "@/lib/env";
import { getIntegrationSecret, markIntegration } from "@/lib/integrations";
import { ExternalApiError, fetchJson } from "./http";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/analytics.readonly",
  "https://www.googleapis.com/auth/webmasters.readonly",
];

const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function buildGoogleAuthUrl(state: string): string {
  const { GOOGLE_CLIENT_ID, GOOGLE_REDIRECT_URI } = googleEnv();
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
};

export async function exchangeGoogleCode(code: string) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = googleEnv();
  const tokens = await fetchJson<TokenResponse>("Google", TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: GOOGLE_REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });
  // The id_token comes straight from Google's token endpoint over TLS, so reading its payload is safe here.
  let email: string | null = null;
  if (tokens.id_token) {
    try {
      const payload = JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString("utf8"));
      email = typeof payload.email === "string" ? payload.email : null;
    } catch {
      // ignore
    }
  }
  return { refreshToken: tokens.refresh_token ?? null, scope: tokens.scope ?? "", email };
}

/** Exchanges the stored refresh token for a short-lived access token. */
export async function getGoogleAccessToken(userId: string): Promise<string> {
  const refreshToken = await getIntegrationSecret(userId, "google");
  if (!refreshToken) throw new ExternalApiError("Google", "Google isn't connected.");
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = googleEnv();
  try {
    const tokens = await fetchJson<TokenResponse>("Google", TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        grant_type: "refresh_token",
      }),
    });
    return tokens.access_token;
  } catch (e) {
    if (e instanceof ExternalApiError && e.status === 400) {
      const msg = "Google access was revoked or expired. Please reconnect Google.";
      await markIntegration(userId, "google", msg);
      throw new ExternalApiError("Google", msg, 400);
    }
    throw e;
  }
}

export async function revokeGoogleToken(token: string): Promise<void> {
  await fetchJson("Google", `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
  }).catch(() => undefined);
}
