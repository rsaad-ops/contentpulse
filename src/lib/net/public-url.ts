import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Guards server-side requests to user-entered URLs (e.g. the WordPress site)
 * against SSRF: only https, only public internet addresses.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

function ipv4ToInt(ip: string) {
  return ip.split(".").reduce((acc, part) => ((acc << 8) + Number(part)) >>> 0, 0);
}

const PRIVATE_V4: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    return PRIVATE_V4.some(([base, bits]) => {
      const mask = (~0 << (32 - bits)) >>> 0;
      return ((n & mask) >>> 0) === ((ipv4ToInt(base) & mask) >>> 0);
    });
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) return isPrivateAddress(lower.slice(7));
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(lower);
  }
  return true; // not an IP at all: treat as unsafe
}

/** Normalizes and validates a site URL; resolves DNS and rejects private targets. */
export async function assertPublicHttpsUrl(input: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new UnsafeUrlError("That doesn't look like a valid web address.");
  }
  if (url.protocol !== "https:") {
    throw new UnsafeUrlError(
      "The address must start with https:// (WordPress application passwords require HTTPS).",
    );
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("Remove the username/password from the address.");
  }
  if (url.port && url.port !== "443") {
    throw new UnsafeUrlError("Custom ports are not supported.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => [] as { address: string }[]);
  if (addresses.length === 0) {
    throw new UnsafeUrlError("We couldn't find that website. Check the address.");
  }
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new UnsafeUrlError("That address points to a private network and can't be used.");
  }
  return url;
}
