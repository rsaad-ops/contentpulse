import "server-only";

export class ExternalApiError extends Error {
  constructor(
    public readonly service: string,
    message: string,
    public readonly status?: number,
    /** Machine-readable error code from the service's response, when it sends one (e.g. WordPress "incorrect_password"). */
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ExternalApiError";
  }
}

/** fetch + timeout + JSON, with a readable error naming the service. */
export async function fetchJson<T>(service: string, url: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store", redirect: "error" });
  } catch (e) {
    const timedOut = e instanceof Error && e.name === "TimeoutError";
    throw new ExternalApiError(service, timedOut ? `${service} didn't respond in time.` : `Couldn't reach ${service}.`);
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON body
  }
  if (!res.ok) {
    const detail =
      (body as { error?: { message?: string } | string; error_description?: string; message?: string; code?: unknown } | null) ??
      null;
    const msg =
      (typeof detail?.error === "object" ? detail.error?.message : undefined) ??
      detail?.error_description ??
      detail?.message ??
      (typeof detail?.error === "string" ? detail.error : undefined) ??
      `HTTP ${res.status}`;
    const code = typeof detail?.code === "string" ? detail.code.slice(0, 100) : undefined;
    throw new ExternalApiError(service, `${service}: ${String(msg).slice(0, 300)}`, res.status, code);
  }
  return body as T;
}
