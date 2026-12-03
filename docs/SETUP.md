# Setup guide: putting ContentPulse online (Phase 2)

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

## Later phases will add
- **Inngest** keys (Phase 3–4): background jobs
- **Anthropic, Firecrawl, SerpApi, Google** keys (Phases 3–4)
- **WordPress** application password (entered inside the app, Phase 3)
