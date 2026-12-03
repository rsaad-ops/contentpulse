import { Inngest } from "inngest";

/**
 * Inngest client. Keys come from env:
 *  - INNGEST_EVENT_KEY   (sending events, production)
 *  - INNGEST_SIGNING_KEY (verifying Inngest's calls to /api/inngest, production)
 * Locally, run the Inngest Dev Server (`npx inngest-cli dev`), which needs no keys.
 */
export const inngest = new Inngest({ id: "contentpulse" });
