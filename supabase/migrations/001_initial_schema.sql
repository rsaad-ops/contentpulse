-- =====================================================================
-- ContentPulse AI — 001_initial_schema.sql
-- Single-user app: every row belongs to auth.users(id) via user_id.
-- RLS is enabled on every table. Policy: user_id = auth.uid().
-- Background jobs use the service-role key (bypasses RLS) and must
-- always filter by user_id explicitly.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.source_category as enum (
  'existing_website', 'existing_blog', 'competitor',
  'industry_publication', 'industry_association'
);

create type public.scrape_status as enum ('pending', 'scraping', 'done', 'failed');

create type public.content_language as enum ('en', 'fr');

create type public.brand_doc_kind as enum (
  'brand_guidelines', 'tone_of_voice', 'audience_persona', 'other'
);

create type public.processing_status as enum ('pending', 'processing', 'done', 'failed');

create type public.integration_type as enum ('google', 'wordpress');

create type public.integration_status as enum ('not_connected', 'connected', 'error');

create type public.job_status as enum ('queued', 'running', 'completed', 'failed', 'cancelled');

create type public.draft_status as enum (
  'generating', 'pending_approval', 'approved', 'rejected', 'pushed_to_wp', 'failed'
);

create type public.trend_source_type as enum ('google_trends', 'industry', 'gsc');

-- ---------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- settings: one row per user (brand voice, niche, context brief)
-- ---------------------------------------------------------------------
create table public.settings (
  user_id                  uuid primary key default auth.uid()
                           references auth.users (id) on delete cascade,
  company_name             text,
  niche                    text,
  seed_keywords            text[] not null default '{}',
  geo                      text not null default 'CA',
  languages                public.content_language[] not null default '{en,fr}',
  brand_guidelines         text,
  tone_of_voice            text,
  target_audience          text,
  target_word_min          integer not null default 1200,
  target_word_max          integer not null default 1800,
  context_brief            jsonb,
  context_brief_updated_at timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint settings_word_range check (target_word_min > 0 and target_word_max >= target_word_min)
);

-- ---------------------------------------------------------------------
-- sources: URLs the user adds
-- ---------------------------------------------------------------------
create table public.sources (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,
  url              text not null,
  category         public.source_category not null,
  notes            text,
  scrape_status    public.scrape_status not null default 'pending',
  scrape_error     text,
  last_scraped_at  timestamptz,
  content_markdown text,
  summary          text,
  topics           text[] not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint sources_url_format check (url ~* '^https?://'),
  constraint sources_user_url_unique unique (user_id, url)
);

create index sources_user_category_idx on public.sources (user_id, category);
create index sources_scrape_status_idx on public.sources (scrape_status);

-- ---------------------------------------------------------------------
-- source_pages: individual pages discovered on a source
-- (blog posts for dedup + internal links, recent industry articles)
-- ---------------------------------------------------------------------
create table public.source_pages (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
               references auth.users (id) on delete cascade,
  source_id    uuid not null references public.sources (id) on delete cascade,
  url          text not null,
  title        text,
  summary      text,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint source_pages_source_url_unique unique (source_id, url)
);

create index source_pages_user_idx on public.source_pages (user_id);
create index source_pages_source_idx on public.source_pages (source_id);
create index source_pages_published_idx on public.source_pages (user_id, published_at desc);

-- ---------------------------------------------------------------------
-- brand_documents: uploaded files (stored in bucket brand-docs)
-- ---------------------------------------------------------------------
create table public.brand_documents (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  kind           public.brand_doc_kind not null default 'other',
  file_name      text not null,
  storage_path   text not null,          -- "{user_id}/{uuid}-{file_name}"
  mime_type      text,
  size_bytes     bigint,
  extracted_text text,
  status         public.processing_status not null default 'pending',
  error          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint brand_documents_path_unique unique (storage_path)
);

create index brand_documents_user_idx on public.brand_documents (user_id);

-- ---------------------------------------------------------------------
-- integrations: non-secret connection info (Google, WordPress)
-- config examples:
--   wordpress: {"site_url": "https://…", "username": "…"}
--   google:    {"account_email": "…", "ga4_property_id": "properties/123",
--               "gsc_site_url": "sc-domain:example.com", "scopes": [...]}
-- ---------------------------------------------------------------------
create table public.integrations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  type            public.integration_type not null,
  status          public.integration_status not null default 'not_connected',
  config          jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz,
  last_error      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint integrations_user_type_unique unique (user_id, type)
);

-- ---------------------------------------------------------------------
-- integration_secrets: ENCRYPTED credentials (AES-256-GCM, app-level).
-- RLS enabled with NO policies -> unreachable from the browser.
-- Only the service role (server code / Inngest) can read or write.
-- ---------------------------------------------------------------------
create table public.integration_secrets (
  integration_id   uuid primary key references public.integrations (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  encrypted_secret text not null,         -- "v1:<iv>:<tag>:<ciphertext>" (base64)
  token_expires_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index integration_secrets_user_idx on public.integration_secrets (user_id);

-- ---------------------------------------------------------------------
-- generation_jobs: one per "generate N blogs" click
-- ---------------------------------------------------------------------
create table public.generation_jobs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,
  status           public.job_status not null default 'queued',
  requested_count  integer not null,                 -- number of TOPICS (1, 2, 4, 6)
  languages        public.content_language[] not null default '{en}',  -- {en}, {fr} or {en,fr}
  total_posts      integer generated always as (requested_count * cardinality(languages)) stored,
  current_step     text,
  progress         integer not null default 0,
  completed_count  integer not null default 0,
  inngest_event_id text,
  warnings         text[] not null default '{}',
  error            text,
  started_at       timestamptz,
  finished_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint generation_jobs_count check (requested_count in (1, 2, 4, 6)),
  constraint generation_jobs_progress check (progress between 0 and 100),
  constraint generation_jobs_languages check (cardinality(languages) between 1 and 2),
  constraint generation_jobs_completed check (completed_count between 0 and requested_count * cardinality(languages))
);

create index generation_jobs_user_created_idx on public.generation_jobs (user_id, created_at desc);
create index generation_jobs_status_idx on public.generation_jobs (status);

-- ---------------------------------------------------------------------
-- blog_drafts
-- ---------------------------------------------------------------------
create table public.blog_drafts (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid()
                        references auth.users (id) on delete cascade,
  job_id                uuid references public.generation_jobs (id) on delete set null,
  regenerated_from      uuid references public.blog_drafts (id) on delete set null,
  topic_group           uuid,          -- EN and FR versions of the same topic share this id
  status                public.draft_status not null default 'generating',
  language              public.content_language not null default 'en',
  title                 text,
  slug                  text,
  meta_description      text,
  focus_keyword         text,
  target_keywords       text[] not null default '{}',
  trend_source          text,
  trend_source_type     public.trend_source_type,
  internal_links        jsonb not null default '[]'::jsonb,  -- [{url, anchorText}]
  content_markdown      text,
  content_html          text,                                -- sanitized, server-rendered
  word_count            integer,
  regeneration_feedback text,
  wp_post_id            bigint,
  wp_edit_link          text,
  approved_at           timestamptz,
  pushed_at             timestamptz,
  error                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint blog_drafts_slug_format check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create index blog_drafts_user_status_idx on public.blog_drafts (user_id, status);
create index blog_drafts_user_created_idx on public.blog_drafts (user_id, created_at desc);
create index blog_drafts_job_idx on public.blog_drafts (job_id);
create index blog_drafts_regenerated_from_idx on public.blog_drafts (regenerated_from);
create index blog_drafts_topic_group_idx on public.blog_drafts (topic_group);

-- ---------------------------------------------------------------------
-- api_usage: every external call, for cost tracking
-- ---------------------------------------------------------------------
create table public.api_usage (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid()
                     references auth.users (id) on delete cascade,
  provider           text not null,       -- anthropic | firecrawl | serpapi | google | wordpress
  operation          text not null,       -- e.g. "write_post", "crawl", "trends_related_queries"
  job_id             uuid references public.generation_jobs (id) on delete set null,
  input_tokens       integer,
  output_tokens      integer,
  units              numeric(12, 2),      -- credits / searches for non-token APIs
  estimated_cost_usd numeric(10, 4) not null default 0,
  created_at         timestamptz not null default now()
);

create index api_usage_user_created_idx on public.api_usage (user_id, created_at desc);
create index api_usage_job_idx on public.api_usage (job_id);

-- ---------------------------------------------------------------------
-- Monthly cap helper: drafts created this calendar month (UTC),
-- excluding failed ones. Regenerations count. Each language version
-- counts as one post (a topic written in EN + FR = 2).
-- ---------------------------------------------------------------------
create or replace function public.blogs_generated_this_month(p_user_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.blog_drafts d
  where d.user_id = p_user_id
    and d.status <> 'failed'
    and d.created_at >= date_trunc('month', now());
$$;

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
create trigger settings_updated_at            before update on public.settings            for each row execute function public.set_updated_at();
create trigger sources_updated_at             before update on public.sources             for each row execute function public.set_updated_at();
create trigger source_pages_updated_at        before update on public.source_pages        for each row execute function public.set_updated_at();
create trigger brand_documents_updated_at     before update on public.brand_documents     for each row execute function public.set_updated_at();
create trigger integrations_updated_at        before update on public.integrations        for each row execute function public.set_updated_at();
create trigger integration_secrets_updated_at before update on public.integration_secrets for each row execute function public.set_updated_at();
create trigger generation_jobs_updated_at     before update on public.generation_jobs     for each row execute function public.set_updated_at();
create trigger blog_drafts_updated_at         before update on public.blog_drafts         for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.settings            enable row level security;
alter table public.sources             enable row level security;
alter table public.source_pages        enable row level security;
alter table public.brand_documents     enable row level security;
alter table public.integrations        enable row level security;
alter table public.integration_secrets enable row level security;  -- no policies on purpose
alter table public.generation_jobs     enable row level security;
alter table public.blog_drafts         enable row level security;
alter table public.api_usage           enable row level security;

-- Owner-only policies. "(select auth.uid())" is evaluated once per query (faster).
create policy "owner_all" on public.settings
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.sources
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.source_pages
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.brand_documents
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.integrations
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.generation_jobs
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner_all" on public.blog_drafts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Usage log: owner can read; only the server (service role) writes.
create policy "owner_read" on public.api_usage
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Belt and braces: browser roles get no privileges on the secrets table.
revoke all on public.integration_secrets from anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage: private bucket for brand documents
-- Path convention: "{user_id}/{uuid}-{file_name}"
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-docs', 'brand-docs', false, 10485760,  -- 10 MB
  array[
    'text/plain', 'text/markdown', 'text/x-markdown',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

create policy "brand_docs_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'brand-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand_docs_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brand-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand_docs_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'brand-docs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'brand-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand_docs_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Realtime: live job progress and new drafts
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.generation_jobs, public.blog_drafts;
