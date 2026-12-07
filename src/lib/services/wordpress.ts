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

/**
 * Turns WordPress's login error into a plain-language reason, so the owner knows what to fix.
 * The codes come from WordPress core (wp-includes/user.php and the REST API).
 */
export function explainWpAuthError(status: number, code?: string): string {
  switch (code) {
    case "invalid_username":
    case "invalid_email":
      return "WordPress doesn't recognize that username. Use your WordPress login username (not your display name).";
    case "incorrect_password":
      return "WordPress says the application password is wrong. Create a new application password in WordPress (Users → Profile → Application Passwords) and paste it exactly.";
    case "application_passwords_disabled":
    case "application_passwords_disabled_for_user":
      return "Application passwords are turned off on this WordPress site, often by a security plugin. Turn them back on, then try again.";
    case "rest_not_logged_in":
      return "WordPress didn't receive the login details. Your web host or a security plugin is likely removing them. Ask your host to allow the \"Authorization\" header for the WordPress REST API.";
    case "rest_forbidden":
    case "rest_cannot_view":
      return "WordPress accepted the login, but this user isn't allowed to do this. Use an Editor or Administrator account.";
  }
  if (status === 403)
    return "WordPress (or a firewall in front of it, such as Wordfence or Cloudflare) blocked the request. Allow access to /wp-json for this app, then try again.";
  return "WordPress rejected the username or application password.";
}

type WpUser = { id: number; name: string; capabilities?: Record<string, boolean> };

/** Confirms the credentials work and the user can create posts. Returns a friendly error otherwise. */
export async function testWordPress(creds: WpCredentials): Promise<{ id: number; name: string }> {
  let me: WpUser;
  try {
    me = await wpRequest<WpUser>(creds, "/wp/v2/users/me?context=edit");
  } catch (e) {
    if (e instanceof ExternalApiError) {
      if (e.status === 401 || e.status === 403) throw new ExternalApiError("WordPress", explainWpAuthError(e.status, e.code), e.status, e.code);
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
