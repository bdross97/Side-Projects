# Cut 26 (app name: Iron Penance)

Private, single-user physique coaching app for a 13-week cut (Dec 1 2026 to Feb 28 2027).
Next.js 16 (App Router) + Tailwind 4 + Drizzle on Neon Postgres + Vercel Blob, deployed on Vercel.

## What's in it

| Screen | Path |
| --- | --- |
| Today: Day 1 onboarding, weigh-in, queued workout, meals at your portion level, water, supplements, steps, quick check, recovery, bedtime | `/` |
| Workout mode: one exercise at a time, one-tap repeat sets, rest timer, swaps, skips, PRs, finish summary | `/workout/[id]` |
| The Reckoning: Sunday check-in, tape, photos with a ghost of Week 1, next week's level | `/checkin` |
| Evidence: weight + 7-day avg + target band, waist, e1RM, adherence heatmap, photo slider | `/progress` |
| The Path: 13-week timeline and milestones computed from your baseline | `/path` |
| Plan: full program, meals, rules | `/plan` |
| Heat & Ice: sauna / plunge / contrast timer | `/timer` |
| Settings: baseline, portion override, schedule, CSV/JSON export | `/settings` |

## Where things live

| Path | What |
| --- | --- |
| `src/plan/` | All plan content. Edit here, not in UI code. |
| `src/engine/` | Pure, unit-tested logic: portion engine (6a), session queue (6b), make-ups and swap prompts (6c), progression and e1RM (6d), recovery flags (6e), milestones, baseline dating, timer sequences. |
| `src/server/` | DB reads/writes and the check-in runner. |
| `src/app/api/` | JSON routes. All behind the passcode cookie. |
| `src/lib/offline.ts` | Write queue: failed writes go to IndexedDB and replay when back online. |
| `public/sw.js` | Service worker: cached app shell and pages for bad gym wifi. |
| `drizzle/` | SQL migrations. Applied automatically before every build. |

## Env vars

| Name | Where it comes from |
| --- | --- |
| `DATABASE_URL` | Neon integration in Vercel (automatic) |
| `BLOB_READ_WRITE_TOKEN` | Blob store connected in Vercel (automatic) |
| `APP_PASSCODE` | You pick it |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `BLOB_ACCESS` | Optional. Set to `public` only if your Blob store is public. Default is private. |

## Local dev

```bash
cd cut26
npm install
cp .env.example .env.local   # fill in the values
npm run db:migrate           # migrations + seed (also runs inside `npm run build`)
npm run dev
```

Without `DATABASE_URL` the Today screen still renders the plan. Preview any day with `/?date=2027-01-11`.
A local Postgres URL (`@localhost` or `@127.0.0.1`) uses a TCP driver; anything else uses Neon's HTTP driver.

## Scripts

`npm test` (node test runner, engine + utils), `npm run typecheck`, `npm run lint`,
`npm run db:generate` after schema edits, `npm run icons` after changing the monogram.

## Look

Hardcore gig-poster theme. Tokens in `src/app/globals.css` (`@theme`), chart and vibration values in
`src/lib/theme.ts`, themed copy in `src/lib/copy.ts`, monogram in `src/lib/brand.ts`.
