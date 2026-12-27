# Sidekick

A private web app for two partners: birthdays, holidays, preparation timelines and reminders. See `SPEC.md` for what it does and `CLAUDE.md` for the project rules.

## What you need

- **macOS**
- **Node.js 24.** If you use [nvm](https://github.com/nvm-sh/nvm), run `nvm install` in this folder; it reads `.nvmrc`.
- **Docker**, running: [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [OrbStack](https://orbstack.dev/). The local database runs inside it.
- **Git**

You do not need to install the Supabase CLI separately. It comes with the project's dependencies and runs through `npm run`.

## First-time setup

1. Get the code and install dependencies:

   ```sh
   git clone <repository-url> sidekick
   cd sidekick
   npm install
   ```

2. Start the local database. The first run downloads several Docker images and can take a few minutes.

   ```sh
   npm run db:start
   ```

   When it finishes, it prints the local addresses and keys.

3. Create your local settings file, `.env.local`, from the running database:

   ```sh
   npm run --silent db:env > .env.local
   ```

   This writes the three settings listed in `.env.example`, using the names the app expects. It overwrites any existing `.env.local`. To do it by hand instead, copy `.env.example` to `.env.local` and fill in `API_URL`, `PUBLISHABLE_KEY` and `SECRET_KEY` from `npm run db:status`.

   These local values are the same on every Supabase install and are not real secrets, but `.env.local` is never committed.

4. Add the invented test household, so you can sign in locally:

   ```sh
   npm run db:seed
   ```

   It creates Alex (`alex@example.test`) and Sam (`sam@example.test`), both with the password `local-dev-password`, plus a few invented people with dates, notes and gift ideas (some shared, some private). These exist only in your local database. Sign in as each to see how visibility works.

5. Check that everything works:

   ```sh
   npm run lint
   npm run typecheck
   npm test
   ```

   All three should finish without errors. Most tests talk to the local database, so it must be running.

6. Start the app:

   ```sh
   npm run dev
   ```

   Open <http://localhost:3000> and sign in as Alex or Sam. If port 3000 is taken, Next.js picks another port and prints it.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Run the app locally with live reload |
| `npm run lint` | Check code style and common mistakes (ESLint) |
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run all tests once: Vitest, then the database tests in `supabase/tests/` |
| `npm run test:watch` | Re-run tests as files change |
| `npm run db:start` | Start the local database (Docker must be running) |
| `npm run db:stop` | Stop the local database. Data is kept. |
| `npm run db:reset` | Wipe the local database, re-apply migrations, then add the test household |
| `npm run db:seed` | Add the invented test household (local only; does nothing if one exists) |
| `npm run db:status` | Show local addresses and keys |
| `npm run --silent db:env` | Print the app's Supabase settings, ready for `.env.local` |
| `npm run db:types` | Regenerate `lib/database.types.ts` from the local database (after any migration) |
| `npm run build` | Make a production build |

Local Supabase Studio (a web view of the database) is at <http://127.0.0.1:54323> while the database is running.

## Project layout

```
app/              Pages and layouts (Next.js App Router)
components/       Shared UI: forms, bottom bar, quick add
lib/              Helpers: auth.ts (signed-in user), people.ts, tasks.ts and occasions.ts (reads),
                  task-groups.ts (Home's groups), dates.ts, form.ts
lib/database.types.ts  Generated from the database by `npm run db:types`; don't edit by hand
lib/supabase/     Helpers that create Supabase clients for the browser, server and proxy
proxy.ts          Runs before each request: refreshes the session, sends signed-out visitors to /login
scripts/          Setup scripts that use the secret key (never imported by the app)
supabase/         Database config, migrations, and database tests (supabase/tests/)
tests/            Tests that sign in as invented people and check what each can see
```

Unit tests sit next to the code they test, named `*.test.ts`.

Task generation (occasions, holidays, steps, "do now") runs inside the database, in `private.generate` in the occasions migration. The app calls `generate_tasks()` when Home opens and after saving plans or dates. It never makes duplicates, so it's safe to run any number of times. Holidays create nothing until their year is set up on the Holidays screen.

## Troubleshooting

- **`Cannot connect to the Docker daemon`**: start Docker Desktop or OrbStack, then run `npm run db:start` again.
- **A test says it could not reach Supabase**: run `npm run db:start`, and re-create `.env.local` with `npm run --silent db:env > .env.local`.
- **"Missing Supabase settings"**: `.env.local` is missing or a value is empty. Run step 3 again.
- **Ports 54321–54324 already in use**: another Supabase project is running. Stop it with `npx supabase stop --project-id <its-id>`, or stop all with `npx supabase stop --all`.

## Accounts

There is no public signup. The two real accounts and the household are created once, by `scripts/setup-household.ts`, which uses the secret key. Passwords must be at least 12 characters. Change yours at `/account/password`; it asks for your current one. To reset a forgotten password, use the Supabase dashboard (Authentication → Users).

## Deploying

The app runs on Vercel and uses a hosted Supabase project. Done once:

1. **Create the Supabase project** in the [Supabase dashboard](https://supabase.com/dashboard): region US West, free plan. Save the database password in your password manager.
2. **Match the local auth settings** in the dashboard, under Authentication:
   - Turn off new user signups.
   - Under **Sign In / Providers → Email**: set "Minimum password length" to 12, turn on "Require current password when updating", and leave "Secure password change" off.
   - When creating the project, untick "Grant API access to new tables automatically" and tick "Enable RLS on new tables automatically". (Local matches this via `auto_expose_new_tables: false`.)
3. **Link and push the database changes** from this folder:

   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```

4. **Create the real accounts.** Make `.env.hosted.local` (never committed) with the hosted `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` from the dashboard (Project Settings → API Keys), then run:

   ```sh
   npm run setup:household
   ```

   It asks for the household name and each person's name and email, then prints a temporary password for each person, once. Delete `.env.hosted.local` afterwards.
5. **Create the Vercel project** from the GitHub repository. Under Environment Variables, add only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the hosted values). Never add the secret key.
6. **Tell Supabase the app's address**: Authentication → URL Configuration → Site URL = the `vercel.app` address.
7. **Sign in** on each phone, then change the temporary password at `/account/password`.

After that, every push to `main` deploys automatically. New migrations go to the hosted database with `npx supabase db push`, only with both partners' agreement.

## Rules worth knowing

- Use invented people in seed data, tests and screenshots.
- Change the database only through migration files in `supabase/migrations/`.
- Never commit `.env.local`, `.env.hosted.local` or any key.
- Every new table turns on RLS in the same migration; `npm test` fails if one doesn't.
