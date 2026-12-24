# Rotorlog

A flight logbook and service tracker for small drone teams: survey, roof and solar inspection, farming, film.

Add a drone and its batteries, do the preflight card, log the flight. Hours and battery cycles add up, and Rotorlog tells you what is ready, due soon or grounded. A grounded drone cannot be flown until someone writes down the fix or does the service.

This is a portfolio project. It has no customers, and it makes no claim about meeting any aviation rule.

## Run it

Needs Node 20.9 or newer. No database to install.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3100
```

Press **Try it with sample data** to get your own sample team.

| Command | What it does |
| --- | --- |
| `npm test` | Unit and database tests, on an in-memory Postgres |
| `npm run typecheck` / `npm run lint` | Types and ESLint |
| `npm run build && npm start` | Production build on port 3100 |
| `npm run db:generate` | Write a new migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |

Browser checks need Microsoft Edge and the built app running on port 3100:

```bash
npm install --no-save playwright-core axe-core
node scripts/browser/e2e.mjs      # every main flow, ends with ALL OK
node scripts/browser/shots.mjs    # accessibility, sideways scroll, screenshots into .shots/
```

Sign-ups are limited to 10 an hour per address and `e2e.mjs` makes four, so stop the app and delete `.data` between repeated runs.

## Deploy

Set `DATABASE_URL` to any Postgres (Neon works well with Vercel). On Vercel the `vercel-build` script applies migrations and then builds. Give preview deployments their own database, or they will migrate the live one. Without `DATABASE_URL` a deployed app stops with a clear error.

## How it is built

Next.js App Router, React, TypeScript, Tailwind 4, Drizzle ORM, Postgres, Zod.

- **Database.** Real Postgres when `DATABASE_URL` is set. Otherwise [PGlite](https://pglite.dev), which is Postgres compiled to run inside Node, so local work and tests use the same SQL and migrations. PGlite is never used on Vercel, where the disk is read-only.
- **One status function.** `checkGear` in `src/lib/status.ts` is pure and decides ready, due soon or grounded. The app, the server-side block and the demo on the landing page all call it. "Due soon" is the last tenth of a service interval. Hours and cycles ground at the limit; a date grounds from the day after.
- **Totals are added up, not stored.** A drone's hours are its starting hours plus the sum of its flights. Fixing or deleting a flight fixes every total, with no counter to drift.
- **Drones and batteries share one table.** Both are a thing with a usage counter, a ground flag and service rules.
- **A flight row opens at preflight and closes at landing.** Partial unique indexes allow one open flight per drone and per battery, even if two pilots tap at the same moment.
- **Team separation, twice.** Every query filters by the signed-in user's team. Foreign keys also include the team id, so the database refuses a link between teams even if a query has a bug. `src/lib/store.test.ts` attacks one team's data from another through every write.
- **Accounts.** scrypt password hashes, random session tokens stored only as SHA-256, httpOnly and sameSite cookies, and login, signup and demo limits kept in Postgres so all servers share them.
- **Demo.** Each visitor gets a separate sample team. Teams older than a day are deleted when the next demo starts.
- **Look.** An airfield: tarmac where drones stand, sky where they fly, white paint on the ground, windsock orange for what you can press. The ring around each drone is its service gauge. Text is B612, drawn for cockpit screens; headings are Saira Extra Condensed, tall like runway numbers.

## Known limits

- No password reset or email check, because the app sends no email.
- Needs a connection. Nothing is saved offline.
- One flight uses one battery and counts as one cycle. Drones that carry two batteries are not covered.
- A team has one owner. The owner cannot leave, pass the team on or delete it from the app.
- The preflight card is the same for every drone.
- The CSV export is built in memory, which is fine up to tens of thousands of flights.
