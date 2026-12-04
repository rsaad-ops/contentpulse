import { buildContext } from "./build-context";
import { extractBrandDoc } from "./extract-brand-doc";
import { generateBatch } from "./generate-batch";
import { healthCheck } from "./health-check";
import { scrapeSource } from "./scrape-source";

/** Every Inngest function served by /api/inngest. */
export const functions = [healthCheck, scrapeSource, extractBrandDoc, buildContext, generateBatch];
