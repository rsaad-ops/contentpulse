# ContentPulse AI — Technical Plan (Phase 1)

> Companion to [SPEC.md](./SPEC.md). SPEC says **what** we build; this file says **how**.

---

## 1. Architecture overview

```mermaid
flowchart LR
  U[You, in the browser] -->|pages & forms| N[Next.js app on Netlify]
  N -->|login, read/write data| S[(Supabase<br/>Postgres + Auth + Storage)]
  N -->|"send event (e.g. blog/batch.generate)"| I[Inngest]
  I -->|runs each step by calling back| N
  N -->|step code calls| X[External APIs<br/>Firecrawl · SerpApi · Google · WordPress]
  I -->|step.ai.infer: long AI calls run on Inngest's side| A[Anthropic API]
  N -->|short AI calls| A
  S -->|Realtime: job progress & new drafts| U
```

**How a blog batch flows:**
1. You click "Generate 2 blogs". The server checks the monthly cap, creates a `generation_jobs` row and sends `blog/batch.generate` to Inngest.
2. Inngest calls our `/api/inngest` endpoint once per **step**. Each step is a short Netlify function call (under ~20s), so the batch as a whole can take several minutes without timing out.
3. Each step updates `generation_jobs.progress`. The browser follows it live through Supabase Realtime.
4. Finished posts are written to `blog_drafts` as `pending_approval`.

---

## 2. Folder structure

```text
contentpulse/
├── SPEC.md                         # product spec (what)
├── PLAN.md                         # this file (how)
├── .env.example                    # every env var, explained
├── netlify.toml                    # Netlify build settings
├── prompts/                        # phase prompts for Claude Code
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql  # tables, security rules, storage bucket
├── src/
│   ├── proxy.ts                    # (Next 16's new name for middleware) refreshes the session, protects /dashboard
│   ├── app/
│   │   ├── login/                  # owner login page
│   │   ├── dashboard/
│   │   │   ├── layout.tsx          # sidebar + top bar
│   │   │   ├── sources/            # web sources, brand voice, Google, WordPress
│   │   │   ├── generate/           # 1/2/4/6 selector + live progress
│   │   │   └── review/             # editor, SEO fields, approve/reject
│   │   └── api/
│   │       ├── inngest/route.ts    # Inngest endpoint (serves all background functions)
│   │       ├── google/
│   │       │   ├── connect/        # starts Google OAuth
│   │       │   └── callback/       # finishes OAuth, stores the encrypted refresh token
│   │       ├── wordpress/test/     # "Test connection"
│   │       └── drafts/[id]/publish # approve + push to WordPress
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   └── …                       # feature components (SourceTable, DraftEditor, …)
│   ├── inngest/
│   │   ├── client.ts               # Inngest client + typed event schemas
│   │   └── functions/
│   │       ├── scrape-source.ts    # sources/scrape
│   │       ├── build-context.ts    # context/build
│   │       ├── generate-batch.ts   # blog/batch.generate
│   │       └── regenerate-draft.ts # blog/regenerate
│   ├── lib/
│   │   ├── supabase/               # browser client, server client, admin (service-role) client
│   │   ├── crypto.ts               # AES-256-GCM encrypt/decrypt for stored credentials
│   │   ├── env.ts                  # validates env vars at startup (Zod)
│   │   ├── ai/
│   │   │   ├── client.ts           # Anthropic SDK client
│   │   │   ├── schemas.ts          # Zod schemas (context brief, topics, blog post)
│   │   │   └── prompts.ts          # prompt builders (untrusted content fenced off)
│   │   ├── services/               # one file per external API, each with typed errors
│   │   │   ├── firecrawl.ts
│   │   │   ├── serpapi.ts
│   │   │   ├── google-analytics.ts
│   │   │   ├── search-console.ts
│   │   │   ├── google-oauth.ts
│   │   │   └── wordpress.ts
│   │   ├── parsing/                # csv, xlsx, pdf, docx → text/rows
│   │   ├── markdown.ts             # markdown → sanitized HTML
│   │   └── usage.ts                # api_usage logging + monthly cap check
│   └── types/
│       └── database.ts             # generated from Supabase (`supabase gen types`)
└── package.json
```

---

## 3. Data model

All tables live in `public` and are owned by the single user (`user_id`). Full SQL is in `supabase/migrations/001_initial_schema.sql`.

| Table | Purpose | Key relations |
|---|---|---|
| `settings` | One row: niche, seed keywords, geo, languages, brand voice text, audience, word range, **context brief** | 1 per user |
| `sources` | Each URL you add, with its category, scrape status, summary and topics | — |
| `source_pages` | Individual pages found on a source (e.g. each post on your blog). Used for duplicate checks, internal links and recent industry topics | → `sources` |
| `brand_documents` | Uploaded brand files, with the text extracted from them | file in Storage `brand-docs/{user_id}/…` |
| `integrations` | Google / WordPress connection settings that aren't secret (site URL, username, chosen GA4 property / GSC site, status) | 1 per type |
| `integration_secrets` | **Encrypted** WordPress password and Google refresh token. No browser access at all; only the server can read it | → `integrations` |
| `generation_jobs` | One row per "generate" click: number of topics, languages (`{en}`, `{fr}` or `{en,fr}`), `total_posts` (calculated as topics × languages), status, current step, progress %, errors | — |
| `blog_drafts` | Every generated post plus its language, SEO metadata, review status and WordPress result. EN and FR versions of one topic share a `topic_group` | → `generation_jobs`, → `blog_drafts` (regenerated from) |
| `api_usage` | Log of every external call, with tokens/units and estimated cost | → `generation_jobs` |

**Draft lifecycle:** `generating → pending_approval → approved → pushed_to_wp`, with side exits to `rejected` (optionally regenerated into a new draft) and `failed`.

---

## 4. Access model (single owner)

- Supabase Auth, email + password. **Turn off public sign-ups** in Supabase (Authentication → Sign In / Providers → "Allow new users to sign up" = off). Create the owner account by hand in the Supabase dashboard.
- `proxy.ts` (Next.js 16's new name for middleware) refreshes the session and redirects anyone who isn't logged in away from `/dashboard/*` and the API routes.
- Extra guard: the server checks that the logged-in email equals `OWNER_EMAIL`. Even if sign-ups were turned back on by mistake, nobody else gets in.
- **Row Level Security (RLS) stays on for every table.** The Supabase "anon" key is public by design (it ships to the browser), so RLS is what actually keeps the data private. The policy is simply `user_id = auth.uid()`.
- Background jobs run with the **service-role** key (server-only), always filtering by `user_id` explicitly.

---

## 5. Background jobs (Inngest)

**Hard rule:** no single step may run longer than **~20 seconds**. Netlify's limit for normal (synchronous) functions depends on plan and settings, and has historically been 10–26s. We design for the safe side, so plan changes never break the app. *Verify the current limit in Phase 2.*

| Function | Trigger event | Steps (each one is a `step.run` unless noted) |
|---|---|---|
| `scrape-source` | `sources/scrape` `{sourceId}` | 1. mark `scraping` · 2. Firecrawl **scrape** (single page, 15s timeout) **or** start an async **crawl** for blog/website sources · 3. `step.sleep('15s')` then poll until the crawl finishes (max ~10 tries) · 4. save `source_pages` · 5. summarize + extract topics (Claude, short call) · 6. mark `done` / `failed` |
| `build-context` | `context/build` (fired after brand docs/settings change or a scrape finishes; debounced 2 min) | 1. load settings, doc texts and source summaries · 2. `step.ai.infer` → structured **Context Brief** · 3. save to `settings.context_brief` |
| `generate-batch` | `blog/batch.generate` `{jobId, count, languages}` | 1. re-check the monthly cap (topics × languages) · 2. SerpApi Trends (rising related queries, geo CA, for each selected language: `hl=en` / `hl=fr`) · 3. GSC opportunities (if connected) · 4. load recent industry topics + existing titles · 5. `step.ai.infer` → pick **N topics** (with dedup + internal links; for "Both", each topic must work for both audiences) · 6. **per topic, per language:** create a `generating` draft (shared `topic_group`) → `step.ai.infer` write the post natively in that language → `step.run` convert to HTML, validate, save as `pending_approval` · 7. mark the job `completed` |
| `regenerate-draft` | `blog/regenerate` `{draftId, feedback}` | 1. mark the old draft `rejected` · 2. `step.ai.infer` rewrite with the feedback · 3. save a new draft (`regenerated_from` = old id) |

**Why `step.ai.infer()`:** with it, Inngest itself makes the request to Anthropic and waits, and our Netlify function isn't running during the wait. A full 1,500-word post (30–90s) fits comfortably. Short calls (summaries under ~10s) use the Anthropic SDK inside a normal `step.run`.
> ⚠️ Verify in Phase 4 that `step.ai.infer` passes through `output_config.format` (structured outputs). **Fallback:** write each post as outline → sections, one `step.run` per section, each under 20s.

**Retries:** Inngest retries failed steps (default 3 here, with backoff). Errors that retrying won't fix (bad credentials, 4xx) throw `NonRetriableError` and mark the draft or job `failed` with a readable message.

**Concurrency:** `generate-batch` is limited to 1 run at a time, so you can't double-click your way into two batches.

---

## 6. Progress tracking

- Each step updates `generation_jobs` (`current_step`, `progress` 0–100, `completed_count`).
- `/dashboard/generate` subscribes to that row via **Supabase Realtime** (`postgres_changes`, filtered by job id). RLS also applies to Realtime, so you only receive your own rows.
- New `blog_drafts` rows appear live in the review queue the same way.

---

## 7. Security

| Risk | Mitigation |
|---|---|
| Stolen WordPress password / Google token | **AES-256-GCM** encryption in `lib/crypto.ts` with a 32-byte `ENCRYPTION_KEY` (env var). Stored as `v1:iv:tag:ciphertext` in `integration_secrets`, a table with RLS on and **no policies**, so only the service role can read it. |
| Secrets reaching the browser | Only `NEXT_PUBLIC_*` vars ship to the browser (Supabase URL + anon key, app URL). The service-role key, API keys and decrypted secrets are used only in server code and Inngest steps. |
| Someone else logging in | Sign-ups off + `OWNER_EMAIL` check + RLS. |
| Prompt injection from scraped pages | Scraped text goes inside clearly delimited `<untrusted_source>` blocks, and the system prompt says it is reference material only. Structured outputs limit what can come back. HTML is sanitized before it reaches WordPress. |
| Malicious uploads | Private bucket, 10 MB limit, allowed MIME types, text extracted server-side. Files are never executed or served publicly. |
| SSRF via user-entered URLs | Scraping goes through Firecrawl (not our server). The WordPress URL must be `https://` and resolve to a public address. |

**Why app-level AES instead of Supabase Vault:** Vault works, but reading it requires SQL functions running with elevated rights, and it ties secrets to one database. App-level AES-GCM is ~30 lines, easy to test, and works the same locally and in production. The trade-off is that you must keep `ENCRYPTION_KEY` safe; losing it means reconnecting Google and WordPress (nothing else is lost).

---

## 8. AI design

- **Model:** `claude-opus-5-5` (Claude Opus 5.5, Anthropic's current default model: $4 input / $20 output per million tokens). Thinking is always on with this model; we set `output_config.effort` explicitly: `medium` for summaries and topic picking, `high` for writing posts.
- **SDK:** the official `@anthropic-ai/sdk`. Structured outputs use `client.messages.parse()` with `output_config: { format: zodOutputFormat(Schema) }`.
  - *Change from the original idea:* we skip the Vercel AI SDK's `generateObject`. Current Claude models reject "forced tool choice", which some structured-output wrappers rely on. The official SDK's native structured outputs avoid that problem.
- **Refusal handling:** check `stop_reason` before reading content. Server-side fallbacks are enabled (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`).
- **Markdown only:** the model writes markdown. HTML is made server-side (`marked` → `sanitize-html`).
- **French:** French posts are written natively in Canadian French (not translated from English), with Canadian spelling and conventions. With "Both", the FR writer gets the same topic plan as the EN writer (and the EN draft as reference), so the two versions cover the same ground without being a word-for-word translation. Slugs and keywords are chosen separately for each language.

**Planned Zod schemas (sketch):**

```ts
// Context Brief: built once, reused in every prompt
const ContextBrief = z.object({
  companySummary: z.string(),
  offerings: z.array(z.string()),
  audiencePersonas: z.array(z.object({ name: z.string(), pains: z.array(z.string()), goals: z.array(z.string()) })),
  voice: z.object({ tone: z.array(z.string()), doList: z.array(z.string()), dontList: z.array(z.string()) }),
  competitorsAngles: z.array(z.string()),
  existingTopics: z.array(z.string()),       // to avoid duplicates
});

// Topic selection
const TopicPlan = z.object({
  topics: z.array(z.object({
    workingTitle: z.string(),
    angle: z.string(),
    focusKeyword: z.string(),
    secondaryKeywords: z.array(z.string()),
    trendSource: z.string(),                  // e.g. "Google Trends: 'ai marketing tools' (rising +250%)"
    trendSourceType: z.enum(["google_trends", "industry", "gsc"]),
    whyNotDuplicate: z.string(),
    internalLinks: z.array(z.object({ url: z.string(), anchorText: z.string() })),
  })),
});

// Blog post
const BlogPost = z.object({
  title: z.string(),                          // ≤ 60 chars target
  slug: z.string(),                           // kebab-case
  metaDescription: z.string(),                // 140–160 chars target
  focusKeyword: z.string(),
  targetKeywords: z.array(z.string()),
  contentMarkdown: z.string(),                // 1,200–1,800 words
});
```
Length rules (word count, meta description length) are enforced in our code after generation. If a post comes back out of range, it is rewritten once, then saved with a warning.

**Duplicate topics:** the topic-picking prompt gets the full list of existing titles (from `source_pages` + previous drafts). For a single site that's a few hundred titles at most: cheap, and no extra service needed. *(Upgrade path if it ever grows to thousands: pgvector embeddings. Anthropic doesn't provide embeddings, so that would need another provider, which is why we're not doing it now.)*

**Estimated AI cost per post** (Opus 5.5): ~10k input tokens + ~6k output tokens (including thinking) ≈ **$0.16**, plus a share of topic picking and context ≈ **$0.20–0.35 per post**. At 5 posts/month that's **about $1–2/month** of AI.

---

## 9. External integrations

| Service | Endpoints we use | Auth | Main failure modes → handling |
|---|---|---|---|
| **Firecrawl** | `scrape` (one page → markdown), `crawl` (async; start, then poll status) | API key (`FIRECRAWL_API_KEY`) | 402 out of credits / 429 rate limit → retry with backoff, then mark the source `failed` with a message · page blocked → `failed`, the rest continue. *Verify the current SDK version (v1 vs v2 API) in Phase 3.* |
| **SerpApi** | `GET https://serpapi.com/search?engine=google_trends&data_type=RELATED_QUERIES&q=…&geo=CA&hl=en|fr` (rising queries); optionally the `google_trends_trending_now` engine | API key (`SERPAPI_API_KEY`) | Empty results for niche terms → fall back to industry + GSC topics · out of quota → job continues without trends, with a warning on the job |
| **Google OAuth** | `accounts.google.com/o/oauth2/v2/auth` (`access_type=offline`, `prompt=consent`) → `oauth2.googleapis.com/token` | Client ID/secret; we store the **refresh token** (encrypted) | Refresh token revoked/expired → mark the integration `error`, show "Reconnect Google" |
| **GA4** | Admin API `accountSummaries.list` (to choose a property) · Data API `properties/{id}:runReport` (top pages by sessions/engagement, last 90 days) | OAuth access token | No properties → helpful message · quota → retry next time |
| **Search Console** | `GET /webmasters/v3/sites` (to choose a site) · `POST /webmasters/v3/sites/{site}/searchAnalytics/query` (queries with high impressions, CTR below 2%, position 5–20) | OAuth access token | Site not verified for this account → message |
| **WordPress** | `GET /wp-json/wp/v2/users/me` (test) · `POST /wp-json/wp/v2/posts` (create a draft) | Basic auth with an **Application Password** (needs HTTPS) | 401 → "check username / application password" · 404 on `/wp-json` → "REST API disabled or permalinks off" · security plugins blocking REST → message with a hint |
| **Anthropic** | Messages API | `ANTHROPIC_API_KEY` | 429/5xx → SDK retries + Inngest retries · `refusal` → server fallback, then the draft is `failed` with a reason |

**Rank Math meta fields.** Rank Math stores the SEO description in the post meta fields `rank_math_description` and `rank_math_focus_keyword`, and WordPress doesn't let the REST API write them by default. In Phase 5 we provide a tiny snippet to paste into the free **Code Snippets** plugin. It registers those two fields for REST. The app then sends `meta: { rank_math_description, rank_math_focus_keyword }` with each post. If the snippet isn't installed, the app still sets the `excerpt` and shows a notice.

---

## 10. Google OAuth setup for a single owner

| Option | What happens | Verdict |
|---|---|---|
| **Internal** (only possible if your email is on **Google Workspace**) | Only accounts in your Workspace organization can sign in. No Google review, and refresh tokens don't expire | ✅ **Best, if available** |
| **External, "Testing"** | Up to 100 test users you add by hand. **Refresh tokens expire after 7 days**, so you'd reconnect weekly | ❌ Annoying |
| **External, "In production", unverified** | You see an "unverified app" warning once and click through. Tokens don't expire weekly. Fine for personal use (<100 users) | ✅ **Best if you don't have Workspace** |

Google's verification review is only needed if outside users will connect. You don't need it.

**✅ Decided: Internal.** The owner's email runs on Google Workspace. Create the OAuth consent screen while signed in with the company Workspace account, and choose user type **Internal**.

---

## 11. Cost controls

- `MONTHLY_GENERATION_LIMIT` (default **5** posts) is checked twice: when you click Generate, and again inside the job. A batch needs `topics × languages` posts of room. Drafts with status `failed` don't count. Regenerations **do** count (each one is a new AI-written post).
- On the Generate page, any 1/2/4/6 card that doesn't fit the remaining room (for the chosen language option) is greyed out, with the reason shown.
- `api_usage` logs every call (provider, operation, tokens/units, estimated USD). The dashboard shows "this month: X/5 blogs, ~$Y spent".
- Inngest concurrency 1 for batch generation.

**Rough monthly running cost at 5 posts/month:**

| Service | Expected |
|---|---|
| Anthropic | ~$1–3 |
| SerpApi | free tier likely enough (a few searches per batch) — verify current plan |
| Firecrawl | free/hobby tier; scraping is mostly one-time — verify current plan |
| Supabase, Netlify, Inngest | free tiers are sufficient for one user |

---

## 12. Owner answers (resolved before Phase 2)

1. **Google Workspace:** yes → OAuth app type **Internal** (section 10).
2. **"6 blogs" vs. the 5/month cap:** keep all cards and grey out the ones that don't fit the remaining room.
3. **Bilingual:** yes, add a **Both** option. Each topic is written natively in EN and FR and counts as 2 posts.
4. **Regenerations count toward the cap:** yes.
5. **WordPress:** HTTPS, and the owner can install Code Snippets → Rank Math fields will be set via REST.

## 13. Other risks
- Google Trends data for niche B2B terms in Canada can be thin, especially in French. The plan falls back to industry and GSC topics automatically.
- Some WordPress hosts or security plugins (Wordfence, iThemes) block REST API logins. The test button will show this clearly.
- Firecrawl is not allowed to crawl some publications. Those sources show as `failed`, and the rest work normally.

---

## 14. Implementation notes (Phase 2)

- **Next.js 16.4.6.** Middleware is now called **proxy** (`src/proxy.ts`). *Cache Components* and *Partial Prefetching* are switched **off**: every page here is private and per-request, so the classic model is simpler.
- **shadcn/ui components** were written by hand in `src/components/ui/` (the shadcn website is blocked from this build environment). Same code style; add more later with `npx shadcn add <component>` from a normal computer.
- **Auth check happens twice:** `proxy.ts` (fast redirect for logged-out visitors) plus `requireOwner()` in every page and action (verifies the session **and** `OWNER_EMAIL`).
- **Fonts:** system font stack (no Google Fonts download at build time).
- **Known audit warnings:** `npm audit` reports 7 issues, all inside Inngest's own dependencies (OpenTelemetry GCP detector → glob/minimatch, and an internal zod 3 copy). None handle visitor input. Fix requires an Inngest release; re-check in Phase 4.
- **Package versions** are pinned exactly and were at least two weeks old when chosen.

### Phase 3 notes
- **Migration 002** (`002_phase3_sources.sql`): adds `sources.name`, `crawl_job_id`, `pages_count` and `source_pages.excerpt`. Re-runnable.
- **AI calls** go through `src/lib/ai/claude.ts`, a wrapper over Inngest `step.ai.infer` (the HTTP call runs on Inngest's side, so long calls don't hit Netlify's timeout). Structured output via `output_config.format` (JSON schema from Zod), server-side fallbacks on, `stop_reason` checked, result validated with Zod, every call logged to `api_usage` with estimated cost. The Anthropic SDK is therefore not needed yet.
- **Untrusted text** (scraped pages, uploaded docs) is wrapped in `<untrusted>` tags that the content can't close early; system prompts say to treat it as data only.
- **Excel parsing** uses `read-excel-file` instead of `xlsx` (the npm `xlsx` package is outdated and has known vulnerabilities).
- **Scraping** uses Firecrawl crawl jobs: started in one step, then checked every 20s in short steps (max ~10 min). Pages per source: own website 25, own blog 40, others 10.
- **Context Brief** rebuild is debounced 2 minutes per owner and triggered by settings saves, finished scrapes, read documents and deletions; also a manual **Rebuild** button.
- **Credentials:** `integration_secrets` (no RLS policies → admin client only), AES-256-GCM. Google stores the refresh token; WordPress the application password. WordPress URLs pass an SSRF guard (https, public IPs only, no redirects followed).
- **Google OAuth:** state cookie (10 min, httpOnly, path `/api/google`) compared in constant time; `prompt=consent` + `access_type=offline` so a refresh token is always returned; granted scopes checked.
- **`.npmrc`** sets `legacy-peer-deps=true` to work around an npm install bug with this dependency tree.
- **Tests:** `npm test` (Vitest) covers encryption, URL safety, spreadsheet import, text extraction, JSON parsing, GSC opportunities and WordPress URL normalization.

### Phase 4 notes
- **`generate-batch`** (`blog/batch.generate`, one at a time per owner, cancellable via `blog/batch.cancel`): gather settings, industry page titles, own titles/pages → Google Trends related queries (SerpApi, one step per seed keyword, max 3) → GSC opportunities + GA4 top pages → topic plan (Claude, effort high) → one `blog_drafts` row per topic × language (status `generating`, counts toward the cap) → write each post (topics in parallel; EN then FR, FR gets the EN text as reference) → length check (`checkPost`) with one rewrite → `pending_approval`. A failed post is marked `failed` (doesn't count) and the batch continues. Progress lives on `generation_jobs`; the Generate page polls it every 4 s.
- **Cap:** checked in the start action (drafts this month, excluding failed) and only one batch can run at a time, so two clicks can't overshoot. Cards over the remaining room are greyed out.
- **Structured outputs:** Zod → JSON schema → `toAnthropicSchema()` strips keywords the API rejects (`maxItems`, string/number limits, `minItems` > 1); Zod still enforces them on the result.
- **Honesty rule** in writing prompts: no invented statistics, studies, quotes or clients.
- **Review (Phase 4 scope):** list + read-only draft view with SEO details and EN/FR link. Markdown → HTML, editing, regenerate and WordPress hand-off are Phase 5.
- **System status** card on Overview: ✅/❌ per service from env presence only; never reads values.

## 15. Phase roadmap

| Phase | Builds | Done when… |
|---|---|---|
| **1. Design** ✅ | SPEC.md, PLAN.md, migration, `.env.example` | Owner has reviewed and answered section 12 ✅ |
| **2. Scaffold + login + settings** ✅ (code) | Next.js + Tailwind + shadcn, Netlify config, Supabase helpers, login, protected dashboard shell, `settings` form (brand voice, niche, keywords), env validation, Inngest client + empty `/api/inngest` | Owner can log in on a Netlify preview URL, save brand settings and see them persist. `tsc` and lint pass |
| **3. Sources + integrations** ✅ (code) | URL add + CSV/XLSX upload, brand doc upload + text extraction, `scrape-source` and `build-context` jobs, Google OAuth + property/site picker, WordPress test button, credential encryption | Owner uploads a spreadsheet, sees sources scraped and summarized, connects Google and WordPress successfully |
| **4. Generation pipeline** ✅ (code) | SerpApi + GSC + topic selection, `generate-batch` with `step.ai.infer`, live progress, cap check, usage logging | Clicking "Generate 2" produces 2 on-brand drafts in the review queue, with live progress and no timeouts |
| **5. Review + publish** | Review UI (editor, preview, compare, SEO fields, trend badge), regenerate with feedback, publish to WordPress (+ Rank Math snippet), security review | An approved post appears as a **draft** in WordPress with the correct title, slug, content and Rank Math description |
