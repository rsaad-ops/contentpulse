---
name: ship-change
description: Checklist for finishing and saving any change to ContentPulse: run the checks, update the docs, commit, push and summarize for the owner. Use when a change is ready to save, or when the owner asks to "save", "ship" or "push" work.
---

# Ship a change

Follow every step. Stop and tell the owner if a step fails; never skip a check.

## 1. Scope
- The change does one thing (or one small group of related things).
- `git status` shows only files that belong to this change. No `.env*` files
  (except `.env.example`), no secrets, no owner email.

## 2. Checks (all must pass)
```bash
npm run typecheck
npm run lint
npm test
npm run build
```
New logic in `src/lib/` gets a `*.test.ts` next to it.

## 3. Docs in step
- Owner decision changed → `SPEC.md`
- Architecture, data model, jobs, security → `PLAN.md`
- New database change → new numbered re-runnable file in `supabase/migrations/`,
  regenerate `src/types/database.ts`, add a "run this SQL" step to `docs/SETUP.md`
- New env var or account → `.env.example` and `docs/SETUP.md` (where to click)
- Progress → "Status" in `CLAUDE.md`

## 4. Security pass
- New pages, Server Actions and Route Handlers call `requireOwner()`.
- No secret is returned to the browser or logged.
- Untrusted text (web pages, documents) sent to the AI is wrapped with `untrusted()`.
- New packages: exact versions, at least two weeks old.

## 5. Save
- Commit with a clear message (what and why), ending with the attribution lines
  required by the session.
- Push to the session's working branch only (`git push -u origin <branch>`).
- Open a pull request only if the owner asks.

## 6. Tell the owner (plain language)
- What changed, in terms of what they'll see in the app.
- What was tested, and what still needs their live test.
- Anything they must do (a setup step, a SQL file to run), with where to click.
- Never include keys or passwords.
