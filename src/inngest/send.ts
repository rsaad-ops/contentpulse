import "server-only";
import { inngest } from "./client";

type Sendable = Parameters<typeof inngest.send>[0];

/**
 * Sends events to Inngest without crashing the calling action.
 * Returns false (and logs) if Inngest isn't reachable/configured, so the
 * UI can say "saved, but background processing isn't set up yet".
 */
export async function sendEvents(payload: Sendable): Promise<boolean> {
  try {
    await inngest.send(payload);
    return true;
  } catch (error) {
    console.error("Failed to send Inngest event(s)", error);
    return false;
  }
}
