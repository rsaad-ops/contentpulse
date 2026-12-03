-- =====================================================================
-- ContentPulse AI — 002_phase3_sources.sql
-- Small additions for Phase 3 (sources import + scraping).
-- Run AFTER 001_initial_schema.sql (Supabase → SQL Editor → paste → Run).
-- =====================================================================

-- Friendly name from the spreadsheet (e.g. "Competitor A").
alter table public.sources add column if not exists name text;

-- Firecrawl crawl job id while a crawl is running (for troubleshooting).
alter table public.sources add column if not exists crawl_job_id text;

-- Number of pages read on the last scrape.
alter table public.sources add column if not exists pages_count integer not null default 0;

-- Short extract of each page (first ~1,500 characters of the main content),
-- used for topic detection and duplicate checks without storing whole pages.
alter table public.source_pages add column if not exists excerpt text;
