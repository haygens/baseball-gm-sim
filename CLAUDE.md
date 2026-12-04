\# CLAUDE.md — Baseball GM Sim (working title)



Read this file, docs/PLAN.md and the last 3 entries of docs/LOG.md before every task.



\## What this is

A single-player, MLB-style baseball manager sim that runs in the browser. The player runs one

organization (a big-league club plus two minor league affiliates): sets lineups and rotations,

scouts, drafts, signs free agents, makes trades and develops players across seasons.

No mini-games. Not an ownership sim (one yearly budget, no ticket prices or stadium upgrades).



\## Stack

\- Vite + React, JavaScript (ES modules)

\- Vitest for unit tests, Playwright (Chromium) for end-to-end tests, ESLint + Prettier

\- The sim runs in the browser; season sims run in a Web Worker so the UI never freezes

\- Saves: IndexedDB in the browser (from P8)

\- Later, optional: cloud saves in Turso, reached ONLY through a Vercel serverless function

\- Hosting: Vercel, auto-deploys when main is pushed. CI: GitHub Actions on every push and PR

\- Dev machine: Windows + PowerShell, repo at M:\\dev\\baseball-gm-sim. npm scripts must work in

&#x20; PowerShell/cmd (no bash-only syntax such as `rm -rf` or `FOO=bar cmd`)



\## Commands

\- `npm install` — install dependencies

\- `npm run dev` — local dev server

\- `npm test` — unit tests (Vitest, single run)

\- `npm run test:e2e` — end-to-end tests (Playwright)

\- `npm run lint` — ESLint

\- `npm run build` — production build

\- `npm run check` — lint + unit + build + e2e; must pass before any Handoff



\## Folder layout

\- `src/sim/` — pure simulation logic. No React, DOM, window or storage imports. Unit-tested.

\- `src/data/` — league config: cities, team nicknames, leagues, divisions, affiliates

\- `src/ui/` — React components and screens

\- `src/storage/` — IndexedDB save/load (from P8)

\- `src/workers/` — Web Workers that run the sim (from P7)

\- `e2e/` — Playwright tests

\- Unit tests sit next to the code as `\*.test.js`



\## Hard rules

1\. Determinism: all randomness in `src/sim/` goes through the seeded RNG (`src/sim/rng.js`,

&#x20;  from P2). Never call `Math.random()` in `src/sim/`. Same seed = same results.

2\. Hidden information: every player has hidden TRUE ratings and potential. The UI shows only

&#x20;  scouted estimates. True ratings appear only behind a debug flag that is off by default.

3\. Licensing: no real MLB team nicknames, logos, "MLB", "Major League Baseball",

&#x20;  "American League", "National League", real stadium names or real player names in code

&#x20;  or shipped data. City and region names are fine. Real stats are used only as aggregate

&#x20;  distributions to calibrate the player generator, never copied player by player.

4\. Secrets: none in code, commits or chat. `.env\*` files are git-ignored. A Turso token lives

&#x20;  only in Vercel environment variables and is read only server-side.

5\. Git: commit in small steps. Never push unless the prompt says so; the user pushes.

&#x20;  Ask before anything destructive (deleting files, rewriting history, breaking the save format).

6\. Dependencies: add none beyond what the prompt allows. List any new one in the Handoff with

&#x20;  the reason.

7\. Save format: from P8 on, saves carry a `saveVersion`. Changing the format needs a migration.

8\. Accessibility: semantic HTML tables for data, keyboard-usable controls, WCAG AA contrast.

9\. Keep the scope of each task to its piece. Note anything else you notice under

&#x20;  "Risks and decisions" instead of fixing it unasked.



\## Domain conventions

\- Ratings use the 20–80 scouting scale (integers). 50 = MLB average.

\- League: 30 teams, two leagues (names TBD), 3 divisions of 5 per league, 162-game season.

\- Each organization: big-league club + AAA affiliate + A affiliate, all in the same state or

&#x20; region (example: Seattle → Tacoma, Everett).

\- Only the player's organization gets full detail. Other organizations' affiliate games are

&#x20; quick-simmed.

\- Scouting: 1 scout per organization, with a skill level and one bias.

\- Draft: 5 rounds. Contracts: years + salary only. Budget: one yearly number.

\- Not in v1: roster rules (40-man, options, Rule 5), international signings, injuries,

&#x20; mini-games, ticket prices, stadium upgrades.



\## Every task ends with a Handoff

Print this in one block at the end of every task, and append the same text to docs/LOG.md:



```

Handoff — \[date] (P\[number])



\[One or two lines: done or not, and anything that blocked it.]



Where I didn't follow the prompt (and why):

\- \[...]



What changed:

\- \[Area]: \[what, briefly]

Changed files: \[list]



Tests:

\- Unit: \[passed/total]

\- End-to-end: \[passed/total]

\- Other checks: \[lint, build, ...]

\- Not run: \[what, and why]



Risks and decisions for you:

\- \[...]



Disk space: \[free space on each drive]



Next piece (from PLAN.md): P\[number] — \[name]



Your next commands:

1\. \[Exact PowerShell command, one per line]

```

