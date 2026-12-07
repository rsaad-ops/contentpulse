# Setup guide: putting ContentPulse online (Phases 2–4)

Plain-language steps. Takes about 30–45 minutes the first time.
**Never paste keys or passwords into chat.** They go only into Supabase/Netlify screens.

---

## Part A: Supabase (database + login)

1. Go to **supabase.com** → sign in → **New project**.
   - Name: `contentpulse`
   - Database password: click *Generate*, then save it in your password manager.
   - Region: **Canada (Central)** if offered, otherwise the closest US East region.
2. Wait ~2 minutes for the project to be ready.
3. **Create the tables:** left menu → **SQL Editor** → **New query**.
   Open `supabase/migrations/001_initial_schema.sql` in GitHub, copy **all** of it, paste, click **Run**.
   You should see "Success. No rows returned".
4. **Turn off public sign-ups:** left menu → **Authentication** → **Sign In / Providers**
   → turn **off** "Allow new users to sign up". Save.
5. **Create your account:** **Authentication** → **Users** → **Add user** → **Create new user**.
   - Email: your work email
   - Password: a strong password (save it in your password manager)
   - Tick **Auto Confirm User**.
6. **Copy three values** (you'll paste them into Netlify in Part B):
   **Project Settings** (gear icon) → **API** (or **API Keys** / **Data API**):
   - **Project URL** → this is `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / publishable** key → this is `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role / secret** key → this is `SUPABASE_SERVICE_ROLE_KEY` ⚠️ keep this one secret

---

## Part B: Netlify (hosting)

1. Go to **netlify.com** → sign in with **GitHub**.
2. **Add new site** → **Import an existing project** → **GitHub** → choose `rsaad-ops/contentpulse`.
   - Branch to deploy: the branch Claude is working on (later: `main`, once merged).
   - Build settings are read from `netlify.toml` automatically. Don't change them.
3. **Before deploying**, click **Add environment variables** (or after: **Site configuration → Environment variables**) and add:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | from Supabase step 6 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase step 6 |
   | `SUPABASE_SERVICE_ROLE_KEY` | from Supabase step 6 |
   | `OWNER_EMAIL` | the email you used in Supabase step 5 |
   | `MONTHLY_GENERATION_LIMIT` | `5` |
   | `NEXT_PUBLIC_APP_URL` | your Netlify address, e.g. `https://contentpulse-xyz.netlify.app` (you can fix this after the first deploy) |

4. Click **Deploy**. Wait ~2–3 minutes.
5. If you set `NEXT_PUBLIC_APP_URL` after the first deploy: **Deploys → Trigger deploy → Deploy site**
   (variables starting with `NEXT_PUBLIC_` only take effect after a new deploy).

---

## Part C: Check it works ✅

1. Open your Netlify address. You should land on the **Sign in** page.
2. Sign in with the email + password from Supabase step 5.
3. Go to **Brand & settings**, fill in your niche, keywords and voice → **Save settings**.
4. **Refresh the page.** Your settings should still be there. 🎉

**If something goes wrong**, copy the message you see (or in Netlify: **Logs → Functions**)
and paste it to Claude. Never paste keys.

| Symptom | Likely cause |
|---|---|
| "Server is missing Supabase configuration" | Netlify env vars missing → add them and redeploy |
| "Incorrect email or password" with the right password | `OWNER_EMAIL` doesn't match the Supabase user's email exactly, or the user isn't confirmed |
| Settings don't save | The SQL in Part A step 3 wasn't run (or failed) |

---

## Part D: Phase 3 — sources, AI, Google and WordPress

Do Parts A–C first. Each step below ends with adding a value in
**Netlify → Site configuration → Environment variables**, then **Deploys → Trigger deploy** once at the end.

### D1. Update the database
Supabase → **SQL Editor** → **New query** → paste **all** of `supabase/migrations/002_phase3_sources.sql` → **Run**.
(Safe to run more than once.)

### D2. Encryption key (protects your WordPress and Google credentials)
Make a random key on your own computer, not in chat:
- **Mac:** open *Terminal* and run `openssl rand -base64 32`
- **Windows:** open *PowerShell* and run
  `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))`

Copy the result into Netlify as `ENCRYPTION_KEY`, and save a copy in your password manager.

### D3. Anthropic (the AI writer)
**console.anthropic.com** → add a payment method → **API Keys** → **Create key** (name: ContentPulse).
Netlify: `ANTHROPIC_API_KEY` = the key, `ANTHROPIC_MODEL` = `claude-opus-5-5`.
Tip: set a monthly spend limit in the Anthropic console (e.g. $20). Expected use is a few dollars a month.

### D4. Firecrawl (reads websites)
**firecrawl.dev** → sign up → **Dashboard → API Keys** → copy. Netlify: `FIRECRAWL_API_KEY`.
The free tier is enough to start (each source reads 10–40 pages).

### D5. Inngest (background jobs)
1. **inngest.com** → sign up → **Manage → Keys (Production)**.
2. Netlify: `INNGEST_EVENT_KEY` = *Event key*, `INNGEST_SIGNING_KEY` = *Signing key*. Do **not** set `INNGEST_DEV`.
3. After the redeploy: Inngest → **Apps → Sync new app** → enter `https://YOUR-SITE.netlify.app/api/inngest` → **Sync**.
   You should see 4 functions: health-check, scrape-source, extract-brand-doc, build-context.

### D6. Google Cloud (Analytics + Search Console, read-only)
1. **console.cloud.google.com** (signed in with your Workspace account) → project picker → **New project** → `ContentPulse`.
2. **APIs & Services → Library** → enable **Google Analytics Data API**, **Google Analytics Admin API** and **Google Search Console API**.
3. **APIs & Services → OAuth consent screen** (or *Google Auth Platform → Branding/Audience*) → User type **Internal** → app name `ContentPulse`, your email as support and developer contact → Save.
4. **Data access / Scopes:** add `.../auth/analytics.readonly` and `.../auth/webmasters.readonly`.
5. **Credentials → Create credentials → OAuth client ID** → *Web application* →
   **Authorized redirect URIs:** `https://YOUR-SITE.netlify.app/api/google/callback` → Create.
6. Netlify: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and
   `GOOGLE_REDIRECT_URI` = `https://YOUR-SITE.netlify.app/api/google/callback` (must match step 5 exactly).

### D7. SerpApi (Google Trends)
**serpapi.com** → **Dashboard** → copy **Your Private API Key**. Netlify: `SERPAPI_API_KEY`.
Each batch uses up to 3 searches (one per seed keyword).

### D8. Redeploy and check
Netlify → **Deploys → Trigger deploy → Deploy site**.
Then open the app's **Overview** page: the **System status** card shows a ✅ for each service that's set up
(it never shows the keys themselves).

### D9. Netlify visitor protection
If your site asks for a **Netlify login** before the app's own sign-in page, background jobs (Inngest) and
Google sign-in can't reach it. Netlify → your site → **Site configuration → Access & security → Visitor access**
→ set protection to **Non-production deploys only**. The app's own login still protects everything.

---

## Part E: Check Phase 3 works ✅

1. **Sources → Websites:** upload a spreadsheet (template: `docs/sources-template.csv`), check the preview, click **Import**.
   Within a few minutes each row goes *Waiting → Reading… → Done* with a page count and summary.
2. **Sources → Brand documents:** upload a PDF or Word file → it becomes *Ready*.
3. **Brand & settings:** a few minutes later the **Context Brief** card fills in.
4. **Sources → Google:** **Connect Google** → allow → pick your GA4 property and Search Console site →
   **Save selection** → **Test with sample data** shows top pages and keyword opportunities.
5. **Sources → WordPress:** in WordPress, *Users → Profile → Application Passwords* → name `ContentPulse` → **Add**.
   In ContentPulse enter the site address, your WordPress username and that application password → **Test & save** → *Connected*.

| Symptom | Likely cause |
|---|---|
| Sources stay on *Waiting* | Inngest keys missing, or the app wasn't synced in Inngest (D5 step 3) |
| Source *Failed* mentioning Firecrawl | `FIRECRAWL_API_KEY` missing/wrong, or the site blocks automated reading |
| "Google isn't set up on the server yet" | One of the three `GOOGLE_*` variables is missing → add and redeploy |
| Google error "redirect_uri_mismatch" | The redirect URI in Google Cloud and `GOOGLE_REDIRECT_URI` differ (check https, no trailing slash) |
| WordPress "doesn't recognize that username" | Use your WordPress **login** username (Users → Profile → *Username*), not your display name |
| WordPress "application password is wrong" | Create a fresh application password and paste it exactly (spaces are fine); not your normal login password |
| WordPress "didn't receive the login details" | Your host or a security plugin strips the login header: ask your host to allow the `Authorization` header for the REST API |
| WordPress "application passwords are turned off" / "blocked the request" | A security plugin (Wordfence, iThemes, etc.) or firewall (Cloudflare) blocks it: turn application passwords on / allow `/wp-json` |
| "ENCRYPTION_KEY isn't set" | Do D2 and redeploy |

---

## Part F: Check Phase 4 (generation) works ✅

1. **Generate:** pick **1** topic and **English** → **Generate 1 post**.
2. A progress bar shows the steps (gathering sources → trends → choosing topics → writing). It takes 3–10 minutes;
   you can leave the page.
3. **Review:** the draft appears as *Ready for review*. Open it to read the article and its SEO details.
4. **Overview:** the counter shows 1 / 5 posts used this month.

| Symptom | Likely cause |
|---|---|
| Stuck on "Waiting to start" | Inngest not synced, or Netlify visitor protection blocks it (D5, D9) |
| Batch failed: "AI declined" or format errors | Rare; try again. If it repeats, send Claude the message shown under the batch |
| Note: "Google Trends unavailable" | `SERPAPI_API_KEY` missing or out of searches. Posts are still written from your sources |

---

## Later phases will add
- **Code Snippets** plugin + a small snippet on WordPress (Phase 5): Rank Math fields
