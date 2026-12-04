import { NonRetriableError } from "inngest";
import { inngest } from "../client";
import { batchCancelRequested, batchGenerateRequested } from "../events";
import { createAdminClient } from "@/lib/supabase/admin";
import { callClaude } from "@/lib/ai/claude";
import { ContextBrief, TopicPlan, BlogPost, type PlannedTopic } from "@/lib/ai/schemas";
import { planningPrompt, writingPrompt, type Lang } from "@/lib/ai/prompts";
import { CATEGORY_LABELS } from "@/lib/sources/categories";
import { getRelatedQueries, SERPAPI_COST_PER_SEARCH } from "@/lib/services/serpapi";
import { getGoogleAccessToken } from "@/lib/services/google-oauth";
import { getTopPages } from "@/lib/services/google-analytics";
import { findOpportunities, getQueries } from "@/lib/services/search-console";
import { checkPost, slugify } from "@/lib/generation/text";
import type { TablesUpdate } from "@/types/database";

type Db = ReturnType<typeof createAdminClient>;

async function setJob(db: Db, jobId: string, patch: TablesUpdate<"generation_jobs">) {
  await db.from("generation_jobs").update(patch).eq("id", jobId);
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message.slice(0, 300) : "Unknown error";
}

/**
 * Generates a batch of blog drafts:
 * gather data → Google Trends → Search Console / GA4 → pick topics → write each post
 * (EN, FR or both; FR written natively with the EN version as reference) → length
 * check with one rewrite → save as "pending approval". Progress is written to
 * generation_jobs so the Generate page can show it live.
 */
export const generateBatch = inngest.createFunction(
  {
    id: "generate-batch",
    triggers: [batchGenerateRequested],
    concurrency: { limit: 1, key: "event.data.userId" },
    retries: 1,
    cancelOn: [{ event: batchCancelRequested, match: "data.jobId" }],
    onFailure: async ({ event, error }) => {
      const { jobId } = event.data.event.data as { jobId: string };
      const db = createAdminClient();
      await setJob(db, jobId, { status: "failed", error: error.message.slice(0, 500), finished_at: new Date().toISOString() });
      await db.from("blog_drafts").update({ status: "failed", error: "Generation stopped." }).eq("job_id", jobId).eq("status", "generating");
    },
  },
  async ({ event, step }) => {
    const { jobId, userId } = event.data;
    const warnings: string[] = [];

    // 1. Load the job, settings and what we already know about our site and industry.
    const ctx = await step.run("gather", async () => {
      const db = createAdminClient();
      const { data: job } = await db
        .from("generation_jobs")
        .select("id, status, requested_count, languages")
        .eq("id", jobId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!job) throw new NonRetriableError("Job not found.");
      if (job.status === "cancelled") throw new NonRetriableError("Job was cancelled.");
      await setJob(db, jobId, { status: "running", started_at: new Date().toISOString(), current_step: "Gathering your sources", progress: 5 });

      const [settings, industry, ownPages, drafts] = await Promise.all([
        db.from("settings").select("*").eq("user_id", userId).maybeSingle(),
        db
          .from("source_pages")
          .select("title, published_at, sources!inner(category, name, url)")
          .eq("user_id", userId)
          .in("sources.category", ["industry_publication", "industry_association", "competitor"])
          .not("title", "is", null)
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(60),
        db
          .from("source_pages")
          .select("url, title, sources!inner(category)")
          .eq("user_id", userId)
          .in("sources.category", ["existing_website", "existing_blog"])
          .not("title", "is", null)
          .limit(300),
        db.from("blog_drafts").select("title").eq("user_id", userId).neq("status", "failed").not("title", "is", null).order("created_at", { ascending: false }).limit(100),
      ]);
      const s = settings.data;
      const brief = ContextBrief.safeParse(s?.context_brief);

      const industryLines = (industry.data ?? []).map((p) => {
        const src = p.sources as unknown as { category: keyof typeof CATEGORY_LABELS; name: string | null; url: string };
        const date = p.published_at ? ` (${p.published_at.slice(0, 10)})` : "";
        return `- [${CATEGORY_LABELS[src.category]}: ${src.name ?? new URL(src.url).hostname}] ${p.title}${date}`;
      });
      const own = ownPages.data ?? [];
      return {
        count: job.requested_count,
        languages: job.languages as Lang[],
        brief: brief.success ? brief.data : null,
        niche: s?.niche ?? "B2B marketing",
        companyName: s?.company_name ?? null,
        seedKeywords: s?.seed_keywords ?? [],
        geo: s?.geo ?? "CA",
        wordMin: s?.target_word_min ?? 1200,
        wordMax: s?.target_word_max ?? 1800,
        industry: industryLines.join("\n"),
        existingTitles: [...own.map((p) => p.title), ...(drafts.data ?? []).map((d) => d.title)].filter(Boolean).join("\n"),
        ourPages: own.slice(0, 80).map((p) => `${p.url} — ${p.title}`).join("\n"),
      };
    });
    if (!ctx.brief) warnings.push("The Context Brief isn't built yet, so posts rely on your settings only.");

    // 2. Google Trends: one short step per keyword (each must finish in under ~20s).
    const keywords = (ctx.seedKeywords.length ? ctx.seedKeywords : [ctx.niche]).slice(0, 3);
    const trendLang: Lang = ctx.languages.includes("en") ? "en" : "fr";
    const trendLines: string[] = [];
    for (const [i, keyword] of keywords.entries()) {
      const r = await step.run(`trends-${i}`, async () => {
        try {
          const rows = await getRelatedQueries(keyword, trendLang, ctx.geo);
          await createAdminClient().from("api_usage").insert({
            user_id: userId, provider: "serpapi", operation: "google-trends", job_id: jobId, units: 1, estimated_cost_usd: SERPAPI_COST_PER_SEARCH,
          });
          return { ok: true as const, rows };
        } catch (e) {
          return { ok: false as const, error: errorText(e) };
        }
      });
      if (r.ok) {
        for (const q of r.rows) trendLines.push(`- "${q.query}" (${q.kind}${q.value ? ` ${q.value}` : ""}; related to "${keyword}")`);
      } else if (i === 0) {
        warnings.push(`Google Trends unavailable: ${r.error}`);
        break;
      }
    }

    // 3. Search Console opportunities + GA4 top pages (optional).
    const google = await step.run("google-data", async () => {
      const db = createAdminClient();
      await setJob(db, jobId, { current_step: "Checking trends and your Google data", progress: 15 });
      const { data } = await db.from("integrations").select("status, config").eq("user_id", userId).eq("type", "google").maybeSingle();
      if (!data) return { gsc: "", ga4: "", warning: null };
      const config = data.config as { ga4PropertyId?: string | null; gscSiteUrl?: string | null };
      try {
        const token = await getGoogleAccessToken(userId);
        const [queries, pages] = await Promise.all([
          config.gscSiteUrl ? getQueries(token, config.gscSiteUrl).then((r) => findOpportunities(r, 25)) : Promise.resolve([]),
          config.ga4PropertyId ? getTopPages(token, config.ga4PropertyId, 90, 15) : Promise.resolve([]),
        ]);
        return {
          gsc: queries.map((q) => `- "${q.query}": ${q.impressions} impressions, CTR ${(q.ctr * 100).toFixed(1)}%, position ${q.position.toFixed(1)}`).join("\n"),
          ga4: pages.map((p) => `- ${p.title || p.path} (${p.path}): ${p.views} views`).join("\n"),
          warning: null,
        };
      } catch (e) {
        return { gsc: "", ga4: "", warning: `Google data unavailable: ${errorText(e)}` };
      }
    });
    if (google.warning) warnings.push(google.warning);

    // 4. Pick the topics.
    await step.run("progress-plan", () => setJob(createAdminClient(), jobId, { current_step: "Choosing topics", progress: 20 }));
    const plan = await callClaude(step, {
      id: "plan-topics",
      userId,
      jobId,
      operation: "topic-plan",
      effort: "high",
      maxTokens: 16000,
      schema: TopicPlan,
      ...planningPrompt({
        count: ctx.count,
        languages: ctx.languages,
        brief: ctx.brief,
        niche: ctx.niche,
        seedKeywords: ctx.seedKeywords,
        trends: trendLines.join("\n"),
        industry: ctx.industry,
        gsc: google.gsc,
        ga4: google.ga4,
        existingTitles: ctx.existingTitles,
        ourPages: ctx.ourPages,
      }),
    });
    const topics = plan.topics.slice(0, ctx.count);
    if (topics.length < ctx.count) warnings.push(`Only ${topics.length} distinct topic(s) were found instead of ${ctx.count}.`);

    // 5. Create one draft row per topic × language (they count toward the monthly cap).
    const drafts = await step.run("create-drafts", async () => {
      const db = createAdminClient();
      const rows = topics.flatMap((t) => {
        const group = crypto.randomUUID();
        return ctx.languages.map((language) => ({
          user_id: userId,
          job_id: jobId,
          topic_group: group,
          status: "generating" as const,
          language,
          title: t.workingTitle.slice(0, 300),
          focus_keyword: t.focusKeyword,
          target_keywords: t.secondaryKeywords,
          trend_source: t.trendSource.slice(0, 500),
          trend_source_type: t.trendSourceType,
          internal_links: t.internalLinks,
        }));
      });
      const { data, error } = await db.from("blog_drafts").insert(rows).select("id, topic_group, language");
      if (error) throw new Error(`Creating drafts failed: ${error.message}`);
      await setJob(db, jobId, { current_step: `Writing ${rows.length} post${rows.length > 1 ? "s" : ""}`, progress: 25 });
      return data;
    });
    const groups = [...new Set(drafts.map((d) => d.topic_group))];
    const draftId = (gi: number, lang: Lang) => drafts.find((d) => d.topic_group === groups[gi] && d.language === lang)!.id;
    const total = drafts.length;

    const saveProgress = async (db: Db) => {
      const { count } = await db.from("blog_drafts").select("id", { count: "exact", head: true }).eq("job_id", jobId).neq("status", "generating");
      const done = count ?? 0;
      await setJob(db, jobId, {
        completed_count: done,
        progress: Math.min(95, 25 + Math.round((70 * done) / total)),
        current_step: done < total ? `Writing posts (${done} of ${total} done)` : "Finishing up",
      });
    };

    // 6. Write each topic (topics in parallel; within a topic EN first, then FR using EN as reference).
    async function writeOne(gi: number, topic: PlannedTopic, lang: Lang, reference?: string): Promise<string | null> {
      const key = `${gi}-${lang}`;
      const id = draftId(gi, lang);
      try {
        const base = {
          topic, language: lang, brief: ctx.brief, niche: ctx.niche, companyName: ctx.companyName,
          wordMin: ctx.wordMin, wordMax: ctx.wordMax, referenceDraft: reference,
        };
        let post = await callClaude(step, {
          id: `write-${key}`, userId, jobId, operation: "write-post", effort: "medium", maxTokens: 24000, schema: BlogPost,
          ...writingPrompt(base),
        });
        let check = checkPost(post, ctx.wordMin, ctx.wordMax);
        if (check.problems.length) {
          post = await callClaude(step, {
            id: `rewrite-${key}`, userId, jobId, operation: "rewrite-post", effort: "medium", maxTokens: 24000, schema: BlogPost,
            ...writingPrompt({ ...base, fixes: check.problems, previous: post.contentMarkdown }),
          });
          check = checkPost(post, ctx.wordMin, ctx.wordMax);
        }
        const final = post;
        const finalCheck = check;
        await step.run(`save-${key}`, async () => {
          const db = createAdminClient();
          const { error } = await db
            .from("blog_drafts")
            .update({
              status: "pending_approval",
              title: final.title.slice(0, 300),
              slug: slugify(final.slug || final.title),
              meta_description: final.metaDescription.slice(0, 320),
              focus_keyword: final.focusKeyword,
              target_keywords: final.targetKeywords,
              content_markdown: final.contentMarkdown,
              word_count: finalCheck.wordCount,
              error: finalCheck.problems.length ? `Check before approving: ${finalCheck.problems.join(" ")}` : null,
            })
            .eq("id", id);
          if (error) throw new Error(`Saving the draft failed: ${error.message}`);
          await saveProgress(db);
        });
        if (finalCheck.problems.length) warnings.push(`"${final.title}" (${lang.toUpperCase()}): ${finalCheck.problems.join(" ")}`);
        return final.contentMarkdown;
      } catch (e) {
        const message = errorText(e);
        warnings.push(`A ${lang.toUpperCase()} post for "${topic.workingTitle}" failed: ${message}`);
        await step.run(`fail-${key}`, async () => {
          const db = createAdminClient();
          await db.from("blog_drafts").update({ status: "failed", error: message }).eq("id", id);
          await saveProgress(db);
        });
        return null;
      }
    }

    await Promise.all(
      topics.map(async (topic, gi) => {
        let english: string | null = null;
        if (ctx.languages.includes("en")) english = await writeOne(gi, topic, "en");
        if (ctx.languages.includes("fr")) await writeOne(gi, topic, "fr", english ?? undefined);
      }),
    );

    // 7. Done.
    const result = await step.run("finish", async () => {
      const db = createAdminClient();
      const { data } = await db.from("blog_drafts").select("status").eq("job_id", jobId);
      const ok = (data ?? []).filter((d) => d.status === "pending_approval").length;
      await setJob(db, jobId, {
        status: ok > 0 ? "completed" : "failed",
        progress: 100,
        completed_count: (data ?? []).length,
        current_step: ok > 0 ? `${ok} draft${ok > 1 ? "s" : ""} ready for review` : "No drafts could be written",
        warnings: warnings.slice(0, 20),
        error: ok > 0 ? null : "All posts failed. See the warnings.",
        finished_at: new Date().toISOString(),
      });
      return { ok };
    });
    return result;
  },
);
