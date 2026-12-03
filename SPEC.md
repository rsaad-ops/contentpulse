# ContentPulse AI — Product Spec

> Source of truth for what we are building. Every phase prompt refers to this file.
> Last updated: Phase 1 (design).

## 1. What it is

A **private, single-user** web app that turns Google Trends, industry news and your own
Analytics / Search Console data into on-brand, SEO-optimized blog drafts. You review
and approve them, and the app sends them to WordPress as drafts.

**Not a SaaS.** One owner account. No teams, roles, workspaces, billing or public sign-up.

## 2. Owner decisions (answered in Phase 1)

| Topic | Decision |
|---|---|
| AI provider | Anthropic (Claude) |
| Niche | B2B marketing |
| Market | Canada (`geo = CA`) |
| Languages | English and French (Canadian French) |
| Blog length | 1,200–1,800 words |
| WordPress SEO plugin | Rank Math SEO |
| WordPress extras | Text only for now (no categories, tags or featured images) |
| Monthly cap | 5 posts per month. Each language version counts as 1 post. Regenerations count |
| "6 blogs" option | Kept, but greyed out whenever it would go over the remaining monthly cap |
| Bilingual | Per batch: English, French, or **Both** (each topic written natively in EN and FR = 2 posts) |
| Reject / regenerate | Yes, with an optional feedback box |
| Sending to WordPress | Manual: one click ("Approve & send to WordPress") per post. Never automatic, never published, always a WordPress **draft**. The owner publishes in WordPress |
| Google setup | Owner uses Google Workspace, so the OAuth app is **Internal** (no Google review, tokens don't expire weekly) |
| WordPress | HTTPS site; owner can install the free Code Snippets plugin (for Rank Math fields) |
| Owner login | One account. Email kept in the `OWNER_EMAIL` env var, never in code |

## 3. Tech stack

- **Framework:** Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui
- **Hosting:** Netlify
- **Database, auth, file storage, realtime:** Supabase (`@supabase/ssr`)
- **Background jobs:** Inngest (each step must finish in under ~20s, Netlify's function limit)
- **AI:** official Anthropic SDK (`@anthropic-ai/sdk`) with structured outputs (`messages.parse` + Zod).
  Long writing calls use Inngest `step.ai.infer()` so they don't count against Netlify's timeout.
- **File parsing:** `papaparse` (CSV), `xlsx` (Excel), `unpdf` (PDF), `mammoth` (DOCX)
- **Web scraping:** Firecrawl (`@mendable/firecrawl-js`)
- **Trends:** SerpApi (Google Trends engine)
- **Markdown → HTML:** `marked`, then cleaned with `sanitize-html`

## 4. Features

### 4.1 Sources hub — `/dashboard/sources`
1. **Web sources:** add URLs one at a time, or upload a CSV/XLSX with the columns `url`, `category`, `name` (optional), `notes` (optional).
   Template: `docs/sources-template.csv`. Column headers are matched loosely (e.g. "URL", "Website", "Type", "Category").
   Friendly category words are accepted too: "competitor", "publication"/"publisher"/"media", "association",
   "our website", "our blog". Before saving, a preview shows every row, flags invalid or duplicate URLs, and lets you fix categories.
   Categories: `existing_website`, `existing_blog`, `competitor`, `industry_publication`, `industry_association`.
   Each source is scraped in the background, and a short summary plus a topic list are stored.
2. **Brand voice and audience:** text fields, plus document uploads (`.txt`, `.md`, `.pdf`, `.docx`)
   for brand guidelines, tone-of-voice rules and audience personas. Also: niche, seed keywords, geo, languages.
   A background job condenses everything into a structured **Context Brief**, so prompts stay short.
3. **Google (GA4 + Search Console):** "Connect Google" button (OAuth, read-only scopes
   `analytics.readonly` and `webmasters.readonly`). Then pick one GA4 property and one GSC site.
   The app pulls top-performing pages (GA4) and high-impression / low-CTR queries (GSC).
4. **WordPress:** site URL, username and Application Password, with a "Test connection"
   button (`GET /wp-json/wp/v2/users/me`).

### 4.2 Generator — `/dashboard/generate`
- "How many blogs do you want to generate?" with cards for 1, 2, 4 and 6.
- Language selector: **English**, **French** or **Both**. "Both" writes each topic natively in each
  language (not translated); the two versions are linked and count as 2 posts.
- Cards that would go over the remaining monthly cap are greyed out, with a short explanation
  (e.g. "4 topics × 2 languages = 8 posts, you have 5 left this month").
- Fires the Inngest event `blog/batch.generate`, which:
  1. Fetches rising Google Trends queries for the niche and seed keywords (geo CA, in the chosen language).
  2. Cross-references them with recent topics from `industry_publication` and `industry_association` sources,
     and with GSC keyword opportunities.
  3. Avoids topics already covered on `existing_website` / `existing_blog`, and picks internal links from them.
  4. Writes exactly N posts (1,200–1,800 words) that follow the Context Brief.
  5. Saves each one to `blog_drafts` with status `pending_approval`.
- A live progress bar is shown while the job runs.

### 4.3 Review — `/dashboard/review`
- Step through the drafts, or compare two side by side.
- Markdown editor with live preview.
- Editable SEO fields: title, slug, meta description, focus keyword, target keywords.
- A badge showing which trend or industry topic inspired the post.
- **Reject / Regenerate**, with an optional feedback box ("shorter, more casual…").
- **Approve & send to WordPress**: posts to `POST {wp_url}/wp-json/wp/v2/posts` with
  `status: "draft"`, title, sanitized HTML content, slug and excerpt. The Rank Math meta description
  and focus keyword are set too (needs a small snippet on the WordPress site; see PLAN.md).
  The returned post ID and edit link are saved, and the status becomes `pushed_to_wp`.

## 5. Non-functional rules
- Secrets (WordPress password, Google tokens, API keys) are never sent to the browser.
  Stored credentials are encrypted.
- Content scraped from the web is untrusted data, never instructions to the AI.
- A clear error message for every external failure (Google, Firecrawl, SerpApi, WordPress, Anthropic).
- Every external API call is logged with an estimated cost.
- Work in phases; stop after each one for owner review.
