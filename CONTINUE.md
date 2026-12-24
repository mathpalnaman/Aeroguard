# Continue here: Rotorlog, second design pass

Paused on 24 December 2026, branch `fullstack`. Delete this file when the pass is finished.

## Where it stands

- The product (accounts, teams, drones, batteries, preflight, flights, services, CSV, demo) is finished and tested. See `README.md`.
- The owner called the first look (pale green paper logbook) a draft: too much empty space at the sides, weak typography, make it at least 5x better.
- The new airfield look is written for every page and builds. Only the landing top and Today have been looked at, at 1440 wide. Treat every other page as unseen.

## Design direction

- **Idea:** the airfield. Tarmac is where drones stand, sky is where they fly, white is paint on the ground. The ring around a drone is its real service gauge; the yellow arc is the last tenth; a red cross means grounded, like a closed runway.
- **Colours** (`src/app/globals.css`): tarmac `#2c3035`, deep `#1b1e21`, sky `#93d5f7`, white. Windsock orange `#ff6a1c` marks what you can press. Status follows airfield signs: ready blue `#0b55bd`, due soon yellow `#ffd426`, grounded red `#cc1430`, always with an icon and a word.
- **Fonts:** B612 for text and data (drawn for cockpit screens). Saira Extra Condensed for headings (tall and squared, like runway numbers). Body 17 px, nothing under 14 px, headings up to 184 px.
- **Layout:** no page-wide cap. `.gutter` gives 16 to 40 px sides. Forms sit beside a live preview.
- **Avoid:** pale green (TradePulse), marigold with oxblood (portfolio), dark green with yellow (CricFolio), small labels above headings, gradient text, glass, icon card grids, hero stats, coloured side borders, section numbers, emoji icons, invented customers or numbers.

## Where things are

- `src/components/drone.tsx`: drone and battery drawings, `Pad` (ring gauge), `Windsock`.
- `src/components/fleet.tsx`: stands, battery rack, next services. `timeline.tsx`: 30 day chart.
- `src/components/preflight.tsx`: preflight form, and the same card on the landing page.
- `src/components/flight-form.tsx`, `gear-form.tsx`, `try-it.tsx`: forms with live preview, landing sample drone.
- Motion is CSS in `globals.css`: props spin, `hop`, `climb` (after Take off), `touch-down` (after logging). All off for reduced motion.
- New read queries in `src/lib/store.ts`: `minutesByDay`, `totalsByPilot`, `listGearFlights`. No schema change.

## Left to do, in order

1. Look at every page at 360, 768, 1440 and 1920 and fix what is weak.
2. Not seen yet and most likely to need work: `/fly` (sticky drone panel on a phone, three columns at 1536 and up), `/fly/[id]`, `/gear/[id]`, `/team`, `/login`, 404, the empty Today for a new team.
3. Look at motion frames: hop, climb, touch-down, cross being painted, reduced motion.
4. Critique the result as a second draft, then fix that too.
5. Run axe and the sideways-scroll check (`shots.mjs`). Neither has been run on the new look.
6. Re-run everything below, then ask the owner about commit, push, deploy and renaming the repo.

## Known problems

- The landing windsock overlapped the second button at 1440. It is now hidden below 1536 and has not been looked at above that.
- Not tested on a real Postgres server, Vercel, a phone or Safari.

## Run and check from a cold start

```bash
npm install
cp .env.example .env.local     # only if .env.local is missing
npm run typecheck && npm run lint && npm test
npm run build && npm start     # http://localhost:3100
```

Env names: `DATABASE_URL` (Postgres, needed when deployed), `PGLITE_DIR` (local database folder). Delete `.data` for an empty local database, with the server stopped.

Browser checks need Microsoft Edge and the app running on 3100:

```bash
npm install --no-save playwright-core axe-core
node scripts/browser/e2e.mjs      # every main flow, ends with ALL OK
node scripts/browser/shots.mjs    # axe, sideways scroll, screenshots into .shots/
```

Sign-ups are limited to 10 an hour per address and `e2e.mjs` makes four, so delete `.data` between repeated runs.
