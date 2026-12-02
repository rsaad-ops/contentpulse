# Phase 1 prompt — Design only (completed)

> Kept for reference. Phase 1 output: `SPEC.md`, `PLAN.md`,
> `supabase/migrations/001_initial_schema.sql`, `.env.example`.

```
You are working in an empty repo for "ContentPulse AI". Read SPEC.md for the full product spec.

IMPORTANT CONTEXT: This is a PRIVATE, SINGLE-USER tool for one owner. It is not a SaaS.
No teams, roles, workspaces, billing, or public sign-up.

This is PHASE 1 of 5: DESIGN ONLY. Do not scaffold Next.js, install packages, or write
any application code in this phase.

Deliverables:
1. PLAN.md: architecture (Mermaid), folder structure, data model, single-owner access
   model, Inngest job design (no step > ~20s; step.ai.infer for long LLM calls; one step
   per blog), Realtime progress via generation_jobs, security (encrypted credentials,
   no secrets in the browser, prompt-injection defense), AI design (Anthropic, markdown
   only, sanitized HTML, Zod schemas), topic dedup, external integrations (endpoints,
   auth, failure modes, retries), Google OAuth options for a single owner, cost controls
   (MONTHLY_GENERATION_LIMIT + api_usage), open questions/risks, phase roadmap with
   acceptance criteria.
2. supabase/migrations/001_initial_schema.sql: every table has user_id = auth.uid()
   RLS; settings, sources, brand_documents, integrations (+ encrypted secrets),
   generation_jobs (requested_count in 1,2,4,6), blog_drafts, api_usage; updated_at
   triggers; indexes; private brand-docs bucket with per-user folder policies; Realtime
   on generation_jobs and blog_drafts.
3. .env.example: every variable, where to get it, server-only vs public.

Rules: keep it simple (single user). Valid Postgres for a fresh Supabase project.
Don't invent package versions. When done, STOP and summarize in plain, non-technical
language, listing the questions the owner must answer before Phase 2.
```
