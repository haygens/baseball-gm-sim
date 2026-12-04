\# LOG.md — Baseball GM Sim



One dated entry per piece, newest at the bottom. Claude Code appends its Handoff here.



\---



\## 2026-12-03 — Planning (no code)



Scope decided in planning chat:

\- MLB-style manager sim, sim-only (no mini-games), not an ownership sim

\- 30 teams, 162 games, city-based teams with original nicknames (licensing-safe)

\- Players generated from real aggregate stat distributions; no real names

\- Each org: big-league club + AAA + A affiliates in the same region

\- 1 scout per org, 5-round draft, simple contracts, one yearly budget

\- Trades with AI teams: in v1

\- Cut from v1: roster rules, international signings, injuries (later), ticket prices

\- Stack: Vite + React, Vitest, Playwright, GitHub Actions, Vercel; IndexedDB saves; Turso later

\- Workflow: planner (Claude chat project) → builder (Claude Code in PowerShell) → you



Next piece: P1 — Scaffold


---

## 2026-12-03 — P1 Scaffold

```
Handoff — 2026-12-03 (P1)

Done. `npm run check` passes; the built page shows the heading, tagline and "Sim v0.1.0" under vite preview. Nothing pushed.

Where I didn't follow the prompt (and why):
- Linter: create-vite 9.4 now ships oxlint, not ESLint, so "ESLint packages the template already uses" was empty. On your answer I dropped oxlint and added the set the Vite React template used to ship: eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, globals.
- App lives in src/ui/App.jsx (not src/App.jsx), to match the CLAUDE.md folder layout. So src/ui/ has no .gitkeep.
- Removed the Vite favicon along with the other logos, so there is no favicon for now.
- Extras, all small: .gitattributes (LF line endings, so Prettier and Windows autocrlf don't fight), .prettierrc.json ({} = defaults, marks Prettier as in use), .prettierignore (keeps Prettier off CLAUDE.md and docs/), a format:check script, and an ESLint rule that bans Math.random in src/sim/ (Hard rule 1).
- I ticked P1 in PLAN.md now because the prompt says so, though PLAN.md says to tick after review and push.

What changed:
- Scaffold: Vite 8 + React 19 app, placeholder page (h1, tagline, small version line), light/dark styles with AA contrast, src/sim/version.js (SIM_VERSION = "0.1.0"), empty folders with .gitkeep
- Tests: Vitest (src/sim/version.test.js; only src/**/*.test.* runs, so e2e specs stay out), Playwright Chromium only (builds, then serves with vite preview on port 4173) with e2e/home.spec.js
- Quality: ESLint flat config, Prettier with default settings (code is formatted with double quotes and semicolons)
- Scripts: dev, build, preview, test, test:watch, test:e2e, lint, format, format:check, check (stops at the first failure with &&, works in PowerShell and cmd)
- CI: .github/workflows/ci.yml runs on every push and PR: npm ci, lint, unit, build, Playwright Chromium with deps, e2e. Uploads playwright-report/ and test-results/ only if the e2e step fails
- Hygiene: .gitignore, .env.example, README.md, package.json (name, version 0.1.0, private, engines node >=24). No vercel.json, since Vercel detects Vite on its own
- Git: repo initialised on main, 5 commits (scaffold, tooling, CI, hygiene, docs)
Changed files: .gitattributes, .gitignore, .env.example, .prettierrc.json, .prettierignore, .github/workflows/ci.yml, README.md, index.html, package.json, package-lock.json, vite.config.js, eslint.config.js, playwright.config.js, src/main.jsx, src/index.css, src/ui/App.jsx, src/sim/version.js, src/sim/version.test.js, src/data/.gitkeep, src/storage/.gitkeep, src/workers/.gitkeep, e2e/home.spec.js, docs/PLAN.md (P1 ticked), docs/LOG.md (this entry). CLAUDE.md and docs/ were committed unchanged apart from those two edits.

Tests:
- Unit: 1/1 passed
- End-to-end: 1/1 passed (Chromium)
- Other checks: lint clean, build OK, prettier --check clean, manual vite preview check OK (h1 "Baseball GM Sim", "Sim v0.1.0" visible)
- Not run: CI on GitHub, because nothing is pushed yet. The Math.random lint rule was checked once with a throwaway file, which I then deleted.

Risks and decisions for you:
- Node: engines is ">=24". CI uses lts/*, which is Node 26 now, while this machine runs 24.22. Both are LTS. Pin a single version if you want them to match.
- Actions are pinned to checkout@v5, setup-node@v5 and upload-artifact@v5. I picked these from memory without checking for newer majors. They work, but you may want to bump them.
- Check builds twice: once in the build step and again inside Playwright's webServer. That costs about a second now. It's worth revisiting if builds get slow.
- On the first push to GitHub, connect the repo in Vercel: framework Vite, build `npm run build`, output `dist`, all defaults.
- Disk: C: has only 4.4 GB free (Playwright browsers took ~330 MB in %LOCALAPPDATA%\ms-playwright) and N: has 0 GB free.

Disk space: C: 4.4 GB free of 60.2 GB; M: 13.6 GB free of 157.6 GB; N: 0.0 GB free of 20.1 GB

Next piece (from PLAN.md): P2 — Seeded RNG + player data model

Your next commands:
1. cd M:\dev\baseball-gm-sim
2. git log --oneline
3. git remote add origin https://github.com/haygens/baseball-gm-sim.git
4. git push -u origin main
```
