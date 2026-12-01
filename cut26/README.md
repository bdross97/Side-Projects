# Cut 26 (app name: Iron Penance)

Private, single-user physique coaching app. 13-week cut, Dec 1 2026 to Feb 28 2027.
Next.js (App Router) + Tailwind + Drizzle on Neon Postgres, deployed on Vercel.

## Status

Phase 1 of 5: scaffold, passcode auth, DB schema + migrations, plan config, read-only Today and Plan screens.

## Where things live

| Path | What |
| --- | --- |
| `src/plan/` | All plan content: schedule, workouts, meals, recovery, milestones, baseline. Edit here, not in UI code. |
| `src/engine/` | Pure functions (portion levels, plan-day resolution). Adaptive engine lands here in Phase 4. |
| `src/lib/time.ts` | America/Denver dates with a 4:00 a.m. rollover. Weeks run Mon to Sun; Week 1 holds the Tue Dec 1 start. |
| `src/db/schema.ts` | Drizzle schema. Migrations in `drizzle/`. |
| `src/proxy.ts` | Auth gate on every page and API route except `/login`. |

## Local setup

```bash
cd cut26
npm install
cp .env.example .env.local   # fill in APP_PASSCODE, AUTH_SECRET, DATABASE_URL
npm run db:migrate           # needs DATABASE_URL
npm run db:seed
npm run dev
```

Without `DATABASE_URL` the app still runs and shows the plan with default settings.
Preview any day with `/?date=2027-01-11`.

## Deploy (Vercel)

1. New Vercel project from this repo, **Root Directory = `cut26`**.
2. Storage tab: add Neon (Marketplace). It sets `DATABASE_URL`.
3. Add env vars `APP_PASSCODE` and `AUTH_SECRET` (`openssl rand -base64 32`).
4. Locally, with the Neon `DATABASE_URL` in `.env.local`: `npm run db:migrate && npm run db:seed`.

## Scripts

`npm test` (node test runner), `npm run typecheck`, `npm run lint`, `npm run db:generate` after schema edits.

## Look

Hardcore gig-poster theme. Tokens live in `src/app/globals.css` (`@theme`), JS copies in `src/lib/theme.ts` (chart styling, vibration patterns), themed copy in `src/lib/copy.ts`. Monogram paths in `src/lib/brand.ts`; regenerate icons with `npm run icons`.
