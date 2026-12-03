import "server-only";
import { assertPublicHttpsUrl } from "@/lib/net/public-url";
import { ExternalApiError, fetchJson } from "./http";

/** Turns whatever the owner pasted (…/wp-admin, …/wp-json, trailing slash) into the site's base URL. */
export function normalizeWpBase(input: string): string {
  let s = input.trim();
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  const url = new URL(s);
  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/(wp-admin|wp-json|wp-login\.php).*$/i, "").replace(/\/+$/, "");
  return url.toString().replace(/\/+$/, "");
}

export type WpCredentials = { siteUrl: string; username: string; appPassword: string };

export async function wpRequest<T>(creds: WpCredentials, path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<T> {
  const base = await assertPublicHttpsUrl(creds.siteUrl);
  const auth = Buffer.from(`${creds.username}:${creds.appPassword}`).toString("base64");
  return fetchJson<T>(
    "WordPress",
    `${base.toString().replace(/\/+$/, "")}/wp-json${path}`,
    { ...init, headers: { ...init.headers, authorization: `Basic ${auth}`, accept: "application/json" } },
    timeoutMs,
  );
}

type WpUser = { id: number; name: string; capabilities?: Record<string, boolean> };

/** Confirms the credentials work and the user can create posts. Returns a friendly error otherwise. */
export async function testWordPress(creds: WpCredentials): Promise<{ id: number; name: string }> {
  let me: WpUser;
  try {
    me = await wpRequest<WpUser>(creds, "/wp/v2/users/me?context=edit");
  } catch (e) {
    if (e instanceof ExternalApiError) {
      if (e.status === 401 || e.status === 403)
        throw new ExternalApiError("WordPress", "WordPress rejected the username or application password.", e.status);
      if (e.status === 404)
        throw new ExternalApiError("WordPress", "No WordPress REST API found at that address. Check the site URL.", 404);
      if (e.message.includes("Couldn't reach"))
        throw new ExternalApiError(
          "WordPress",
          "Couldn't reach the site. If it redirects (e.g. to www.), enter the final address exactly.",
        );
    }
    throw e;
  }
  if (me.capabilities && me.capabilities.edit_posts === false) {
    throw new ExternalApiError("WordPress", "This WordPress user isn't allowed to create posts. Use an Editor or Administrator account.");
  }
  return { id: me.id, name: me.name };
}
