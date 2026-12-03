import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { functions } from "@/inngest/functions";

// Inngest calls this endpoint to run each step. Requests are verified
// with INNGEST_SIGNING_KEY in production, so it is public on purpose.
export const { GET, POST, PUT } = serve({ client: inngest, functions });
