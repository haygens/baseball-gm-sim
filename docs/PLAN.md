\# PLAN.md — Baseball GM Sim



Tick each box when its Handoff is reviewed and the change is pushed.

Follow-up fixes use letters (P4b, P4c) and are logged in docs/LOG.md.



\## Phase 1 — Foundation

\- \[x] P1: Scaffold — Vite + React, Vitest, Playwright, ESLint/Prettier, CI, placeholder page, Vercel-ready

\- \[ ] P2: Seeded RNG + player data model (hidden true ratings 20–80, potential, age, handedness, position)

\- \[ ] P3: Player generator calibrated to MLB-like distributions (hitters and pitchers)



\## Phase 2 — The sim

\- \[ ] P4: Plate appearance engine (hitter vs pitcher ratings → outcome) + stat-range tests

\- \[ ] P5: Full game sim: innings, baserunning, pitcher fatigue, simple AI manager, box score

\- \[ ] P6: League setup: 30 city teams, nicknames, 2 leagues, 6 divisions, 162-game schedule

\- \[ ] P7: Season sim in a Web Worker: standings, league leaders, playoffs



\## Phase 3 — Playable (milestone: sim a full season with your own lineup)

\- \[ ] P8: Save/load with IndexedDB (versioned save format)

\- \[ ] P9: Simple UI: roster, lineup, rotation, bullpen order, standings, player pages, box scores



\## Phase 4 — Farm system

\- \[ ] P10: Player development and aging between seasons

\- \[ ] P11: Two affiliates per org (AAA + A, regional cities), quick-sim, call-ups and send-downs

\- \[ ] P12: AI farm management for the other 29 organizations



\## Phase 5 — Scouting and draft

\- \[ ] P13: Scout per org (skill + bias), estimated ratings, 20–80 reports with generated text

\- \[ ] P14: Yearly draft classes + 5-round draft, AI draft boards



\## Phase 6 — Offseason

\- \[ ] P15: Contracts (years + salary), re-signing, free agency, yearly budget, offseason loop



\## Phase 7 — Trades

\- \[ ] P16: Player value formula + 1-for-1 trades with AI acceptance rules

\- \[ ] P17: Multi-player trades + occasional AI-to-AI trades + anti-exploit checks



\## Phase 8 — Finish

\- \[ ] P18: Balance pass against real MLB aggregate stat distributions

\- \[ ] P19: Polish, README, demo save, portfolio write-up



\## Later (not v1)

\- Cloud saves in Turso via a Vercel function

\- Injuries

\- Roster rules (40-man, options, Rule 5)

\- International signings

