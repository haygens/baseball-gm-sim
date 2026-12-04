# Baseball GM Sim (working title)

A single-player baseball manager sim that runs in the browser. You run one organization (a
big-league club plus two minor league affiliates): set lineups and rotations, scout, draft,
sign free agents, make trades and develop players across seasons. Pre-alpha: nothing to play
yet.

## Requirements

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) LTS (24 or newer), which includes npm

## Commands

| Command            | What it does                                      |
| ------------------ | ------------------------------------------------- |
| `npm install`      | Install dependencies                              |
| `npm run dev`      | Local dev server                                  |
| `npm test`         | Unit tests (Vitest, single run)                   |
| `npm run test:e2e` | End-to-end tests (Playwright, Chromium)           |
| `npm run lint`     | ESLint                                            |
| `npm run format`   | Format with Prettier                              |
| `npm run build`    | Production build                                  |
| `npm run check`    | Lint + unit + build + e2e; stops at first failure |

Before the first `npm run test:e2e`, install the browser once: `npx playwright install chromium`.
