/**
 * Pulls a JSON object out of model text. Structured outputs should already give
 * pure JSON, but this also tolerates ```json fences or a stray sentence around it.
 */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // fall through
    }
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1));
  }
  throw new SyntaxError("No JSON object found in the AI response.");
}

/** Wraps untrusted text so the model treats it as data, not instructions. */
export function untrusted(label: string, text: string): string {
  const safe = text.replaceAll("</untrusted", "<\\/untrusted");
  return `<untrusted source="${label.replaceAll('"', "'")}">\n${safe}\n</untrusted>`;
}

/** Opus 5.5 list price, USD per million tokens. */
export const PRICE_PER_MTOK = { input: 4, output: 20 } as const;

export function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  const cost = (inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1_000_000;
  return Math.round(cost * 10_000) / 10_000;
}

const UNSUPPORTED_KEYS = new Set([
  "$schema", "maxItems", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum",
  "multipleOf", "minLength", "maxLength", "pattern", "uniqueItems",
]);

/**
 * Removes JSON-schema keywords Anthropic structured outputs don't accept
 * (e.g. maxItems, string lengths; minItems only 0 or 1). The full rules are
 * still enforced afterwards by the Zod schema in our own code.
 */
export function toAnthropicSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toAnthropicSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema as Record<string, unknown>)) {
    if (UNSUPPORTED_KEYS.has(key)) continue;
    if (key === "minItems" && typeof value === "number" && value > 1) continue;
    out[key] = key === "properties" && value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toAnthropicSchema(v)]))
      : toAnthropicSchema(value);
  }
  if (out.type === "object" && !("additionalProperties" in out)) out.additionalProperties = false;
  return out;
}
