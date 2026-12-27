# Sidekick

Private web app for two partners: birthdays, holidays, preparation timelines and reminders. Read `SPEC.md` before planning any feature.

## How to work

- Work on one milestone from `SPEC.md` section 5 at a time. Do not start the next without being asked.
- Before a milestone, give a short plan and wait for approval.
- Explain choices in plain language. The owner is learning the codebase.
- Prefer the simplest thing that works for two people. Ask before adding a service or a significant dependency.
- Work on a branch, not directly on `main`. Commit or push only when asked.
- Do not add co-author or "Generated with" lines to commits or pull requests.

## Stack

Next.js App Router, TypeScript (strict), Tailwind CSS, Supabase (Postgres, Auth, RLS), Vercel, web push. Check current official docs for setup and APIs rather than relying on memory.

## Commands

Node 24 (`.nvmrc`), npm. Docker must be running for the database. Full setup in `README.md`.

- Install: `npm install`
- Start local database: `npm run db:start` (stop: `npm run db:stop`, status and keys: `npm run db:status`)
- Reset local database (re-applies migrations, then adds the invented test household): `npm run db:reset`
- Add the test household only: `npm run db:seed` (Alex and Sam, `@example.test`, password `local-dev-password`)
- Write `.env.local` from the running database: `npm run --silent db:env > .env.local`
- Regenerate database types after a migration: `npm run db:types` (writes `lib/database.types.ts`)
- Run locally: `npm run dev` (http://localhost:3000)
- Lint: `npm run lint`
- Type check: `npm run typecheck` (runs `next typegen` first so route types exist on a fresh clone)
- Test: `npm test` (Vitest, then pgTAP tests in `supabase/tests/`; needs the local database running)
- Create the real household on hosted Supabase (one time, needs approval): `npm run setup:household`

Task generation lives in the database (`private.generate`). The app calls `generate_tasks()` after saving occasions or dates and when Home opens; it's safe to repeat. Tests fix "today" with `generate_tasks_as_of` (secret key only).

Gotchas: a SELECT policy that looks its own table up by id can't see a row being inserted, so `insert().select()` fails; write such policies against the row's columns. Multi-row `insert()` with different keys per row sends nulls instead of defaults unless you pass `{ defaultToNull: false }`.

Cache Components is on. Never cache per-user data on the server (`"use cache"`); read the session behind `<Suspense>`.

The installed Next.js ships its own docs in `node_modules/next/dist/docs/`. Prefer them over memory, since APIs change between versions.

## Privacy rules (never break these)

- Turn on RLS for every table, in the same migration that creates it.
- Every table with private data needs tests signed in as both partners, proving what each can and cannot see.
- The Supabase secret/service-role key is server-only. Code that uses it bypasses RLS, so it must filter by visibility itself and be tested.
- Never reveal that a private item exists: not in counts, totals, errors, requests or notifications.
- Notification text must be safe on a lock screen: no gift names or recipients.
- Do not log personal content.

## Data and secrets

- Never commit secrets. Keep them in `.env.local`, and list the names only in `.env.example`.
- Use invented people in seed data, tests, screenshots and commit messages.
- Develop against local Supabase. Do not touch the hosted database without explicit approval.
- Change the database only through migration files. Never edit a migration that has already been applied to the hosted database.

## Dates

- Birthdays and holidays are date-only values. Do not store them as timestamps or convert them between timezones.
- Use each user's timezone to decide what "today" is.
- Task generation and notifications must be safe to run repeatedly.

## Before saying something is done

Run lint, type check and tests, and report the actual results. Say plainly what was not tested.
