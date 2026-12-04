import "server-only";
import { NonRetriableError, type GetStepTools } from "inngest";
import { z } from "zod";
import type { inngest } from "@/inngest/client";
import { anthropicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { estimateCostUsd, extractJson, toAnthropicSchema } from "./json";

type Step = GetStepTools<typeof inngest>;
export type Effort = "low" | "medium" | "high";

export type ClaudeCall<T extends z.ZodType> = {
  /** Unique step id within the function run. */
  id: string;
  userId: string;
  /** Short label stored in api_usage, e.g. "source-summary". */
  operation: string;
  system: string;
  prompt: string;
  schema: T;
  maxTokens?: number;
  effort?: Effort;
  jobId?: string | null;
};

/**
 * Calls Claude via Inngest's step.ai.infer (the request runs on Inngest's side, so
 * long calls don't hit Netlify's function timeout), asks for JSON matching `schema`,
 * validates it, and logs token usage + estimated cost.
 */
export async function callClaude<T extends z.ZodType>(step: Step, call: ClaudeCall<T>): Promise<z.infer<T>> {
  const { ANTHROPIC_API_KEY, ANTHROPIC_MODEL } = anthropicEnv();
  const maxTokens = call.maxTokens ?? 8000;
  const jsonSchema = toAnthropicSchema(z.toJSONSchema(call.schema, { target: "draft-2020-12" }));

  // The adapter's types predate output_config / fallbacks, so the body is widened here.
  const body = {
    max_tokens: maxTokens,
    system: call.system,
    messages: [
      {
        role: "user" as const,
        content: `${call.prompt}\n\nRespond with a single JSON object that matches the required schema. No other text.`,
      },
    ],
    output_config: { effort: call.effort ?? "medium", format: { type: "json_schema", schema: jsonSchema } },
    fallbacks: "default",
  };

  const response = await step.ai.infer(call.id, {
    model: step.ai.models.anthropic({
      model: ANTHROPIC_MODEL,
      apiKey: ANTHROPIC_API_KEY,
      betaHeaders: ["server-side-fallback-2026-07-01"],
      defaultParameters: { max_tokens: maxTokens },
    }),
    body: body as unknown as Parameters<Step["ai"]["infer"]>[1]["body"],
  });

  await step.run(`${call.id}-usage`, async () => {
    const input = response.usage?.input_tokens ?? 0;
    const output = response.usage?.output_tokens ?? 0;
    await createAdminClient()
      .from("api_usage")
      .insert({
        user_id: call.userId,
        provider: "anthropic",
        operation: call.operation,
        job_id: call.jobId ?? null,
        input_tokens: input,
        output_tokens: output,
        estimated_cost_usd: estimateCostUsd(input, output),
      });
  });

  const stop = response.stop_reason as string | null;
  if (stop === "refusal") throw new NonRetriableError("The AI declined to process this content.");
  if (stop === "max_tokens") throw new Error("The AI response was cut off because it was too long.");

  const text = (response.content as Array<{ type: string; text?: string }>)
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("");

  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch {
    throw new Error("The AI response wasn't in the expected format.");
  }
  const parsed = call.schema.safeParse(raw);
  if (!parsed.success) throw new Error(`The AI response didn't match the expected shape: ${parsed.error.message.slice(0, 300)}`);
  return parsed.data;
}
