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

---

## 2026-12-03 — P2 Seeded RNG + player data model

```
Handoff — 2026-12-03 (P2)

Done. `npm run check` passes (lint, 44/44 unit, build, 1/1 e2e). Nothing pushed.

Where I didn't follow the prompt (and why):
- Number seeds must be integers, not just finite: createRng(1.5) throws. Silently truncating would make 1.5 and 1 the same seed.
- Added a small extra export, rngFromState(state), so a save can rebuild an RNG without inventing a throwaway seed first. setState works too.
- validatePlayer also rejects unknown top-level fields and rating keys from the other type, and checks age against a sanity range of 16–50. The prompt only said "age (integer)".
- e2e: changed only the version string in the existing check ("Sim v0.2.0").

What changed:
- RNG (src/sim/rng.js): hand-written sfc32. createRng(seed) with next, int, float, chance, pick, shuffle (returns a copy), normal (Box–Muller, no cached spare), getState/setState, fork(label). Clear errors on bad input. Checked against the reference sfc32 over 10,000 draws, and the first values for seed 12345 are pinned in a test.
- Player model (src/sim/player.js): JSDoc typedef, a hidden-information comment block, constants (RATING_MIN/MAX, AGE_MIN/MAX, PLAYER_TYPES, BATS, THROWS, HITTER_/PITCHER_POSITIONS, HITTER_/PITCHER_RATING_KEYS, POSITIONS_BY_TYPE, RATING_KEYS_BY_TYPE, PLAYER_FIELDS, OVERALL_WEIGHTS). validatePlayer returns every problem it finds. createPlayer throws on any problem and returns a plain, unfrozen copy. overall() is marked HIDDEN DATA.
- CI: .nvmrc = 24, ci.yml uses node-version-file: .nvmrc. Bumped actions/checkout, setup-node and upload-artifact from v5 to v7. Checked against the GitHub API today: latest releases are checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2, and the v7 tags exist. setup-node v7 documents node-version-file.
- Version: 0.2.0 in package.json, package-lock.json and SIM_VERSION. e2e expectation updated.
- Docs: P2 ticked, this entry.
Changed files: src/sim/rng.js, src/sim/rng.test.js, src/sim/player.js, src/sim/player.test.js, src/sim/version.js, .nvmrc, .github/workflows/ci.yml, package.json, package-lock.json, e2e/home.spec.js, docs/PLAN.md, docs/LOG.md

Tests:
- Unit: 44/44 passed (rng 24, player 19, version 1), whole suite under 1 s
- End-to-end: 1/1 passed (Chromium)
- Other checks: lint clean (Math.random rule still active on src/sim/), build OK, prettier --check clean
- Not run: CI on GitHub (nothing pushed). The v7 actions are untested until your push.

Risks and decisions for you:
- PRNG: sfc32. Why: 128-bit state (mulberry32 has only 32), passes PractRand/BigCrush, guaranteed period of at least 2^32 with ~2^127 expected, and only 32-bit integer maths, so every engine gives the same results. Strings are hashed with FNV-1a 32-bit, prefixed with "s:" so "7" and 7 differ. The 32-bit seed is expanded with splitmix32, followed by 12 warm-up draws. So there are only 2^32 distinct starting seeds. That's fine for a game.
- Fork: fork(label) reads the parent's state and does NOT advance it. The parent's upcoming values never change, and the same label from the same parent state gives the same child. Two systems that fork the same label at the same moment get identical streams, so use distinct labels ("schedule", "games", "development").
- int() uses multiply-and-floor. The bias is at most range/2^32, which is negligible here.
- RNG state format is { algo: "sfc32", s: [4 uint32] }. Once saves exist (P8), changing the algorithm or state shape breaks replays. The pinned-values test guards against that.
- Validation is strict: unknown fields are rejected. Later pieces that add player fields (contract, stats, scouting) must extend PLAYER_FIELDS and validatePlayer. That's deliberate, so save data stays clean.
- overall() weights are placeholders. Pitchers use one set of weights for SP and RP, so stamina counts for relievers too. P18 can tune them.
- Throws L at C, 2B, SS or 3B is allowed. That's not a model rule; the generator in P3 can make it rare.
- Disk: C: is low (4.7 GB) and N: is full.

Disk space: C: 4.7 GB free of 60.2 GB; M: 13.5 GB free of 157.6 GB; N: 0.0 GB free of 20.1 GB

Next piece (from PLAN.md): P3 — Player generator calibrated to MLB-like distributions

Your next commands:
1. cd M:\dev\baseball-gm-sim
2. git log --oneline -6
3. git push
```

---

## 2026-12-03 — P3 Player generator

```
Handoff — 2026-12-03 (P3)

Done. `npm run check` passes (lint, 88/88 unit, build, 1/1 e2e). `npm run sample` ran; its output is below. Nothing pushed.

Where I didn't follow the prompt (and why):
- Name blocklist holds hashes, not names. A plain array of famous ballplayers' full names would put real player names in shipped code, which Hard rule 3 forbids. BLOCKED_NAME_HASHES has 38 FNV-1a hashes (hashString from rng.js) of lowercase "first last". 24 of the 38 names have both parts in the lists, so a re-roll can actually happen for them. The plain list is not committed; ask me and I'll print it in chat.
- generateName(rng, { blockedHashes }) takes an optional override, so the re-roll test can block a known name without naming a real person.
- Surnames: 389 (first names 307). That's a bit over ~300, because the extra surnames add variety.
- eslint.config.js: added scripts/**/*.js to the Node-globals block so the sample script lints. This file wasn't in the prompt.
- Sample script takes optional args: npm run sample -- [level] [count] [seed]. With no args it uses mlb, 1000, "sample-p3", as the prompt asked.
- Hitters who throw L at C/2B/3B/SS get a 0.2% chance, not zero ("almost never"). In the 5,000-hitter sample that's 4 players.
- player.js unchanged.

What changed:
- Names: src/data/names.js (FIRST_NAMES 307 and LAST_NAMES 389, generic names from many backgrounds, frozen). src/sim/names.js: generateName and nameHash, plus a hashed blocklist that re-rolls a blocked name (up to 100 tries, then throws).
- Generator (src/sim/generator.js): generatePlayer(rng, { type, position?, level?, age?, id? }) builds the player with createPlayer. Each call forks a "player" child, then advances the caller's rng by exactly one draw. Sub-forks: position, hands, age, ratings (+stamina), potential, names, id. So name-list changes, a forced age or a forced position never change the ratings stream. Ratings = level mean + position modifier + spread × (shared talent draw + independent noise), with a power trade-off on the contact/avoidK noise. Rounded and clamped to 20–80. Stamina comes from a bounded-normal draw by role, so nothing piles up at the bounds. Ids are "p_" + 16 hex digits drawn from the rng. Options are validated with clear errors. All tuning lives in exported constants: LEVELS, LEVEL_PROFILES, TALENT_SHARE, RATING_TALENT_LOADING, POWER_TRADEOFF, POSITION_PROFILES, STAMINA_PROFILES, STAMINA_LEVEL_FACTOR, POSITION_WEIGHTS, HANDEDNESS, POTENTIAL_PROFILE.
- Dev tool: scripts/sample-players.js plus the "sample" npm script. Not part of check.
- Version: 0.3.0 in package.json, package-lock.json and SIM_VERSION. e2e expectation updated.
- Docs: P3 ticked, this entry.
Changed files: src/data/names.js, src/sim/names.js, src/sim/names.test.js, src/sim/generator.js, src/sim/generator.test.js, scripts/sample-players.js, package.json, package-lock.json, eslint.config.js, src/sim/version.js, e2e/home.spec.js, docs/PLAN.md, docs/LOG.md

Tests:
- Unit: 88/88 passed (generator 36, names 8, rng 24, player 19, version 1). Whole suite ~2 s.
- End-to-end: 1/1 passed (Chromium)
- Other checks: lint clean, build OK, prettier --check clean, no Math.random or Date in src/sim/
- Not run: CI on GitHub (nothing pushed)

Sample (npm run sample: seed "sample-p3", mlb, 1000 of each type):
  hitters   mean   sd  min max  70+   =20  =80
  contact   49.7  8.6   22  74  1.0%  0.0% 0.0%
  power     50.6  9.0   23  80  2.5%  0.0% 0.2%
  eye       50.4  8.7   22  80  1.2%  0.0% 0.3%
  avoidK    50.2  8.3   22  76  1.3%  0.0% 0.0%
  speed     48.9  9.6   20  80  1.3%  0.3% 0.2%
  fielding  51.1  9.8   20  80  2.3%  0.1% 0.3%
  arm       50.7  9.0   25  80  1.8%  0.0% 0.1%
  overall 50.2 sd 5.0 (36–68); age 21–38, mean 28.7; potential gap 2.1/rating
  throws L 14.5% R 85.5%; bats L 33.1% R 61.9% S 5.0%
  positions C 144, 1B 99, 2B 108, 3B 120, SS 127, LF 101, CF 123, RF 91, DH 87
  corr power~contact -0.05, power~avoidK -0.10, contact~eye 0.39; L-throwing C/2B/3B/SS: 2
  fielding SS 56.2 / 1B 43.9; speed CF 56.4 / C 43.0; power DH 56.1 / SS 46.4
  pitchers  mean   sd  min max  70+   =20  =80
  stuff     50.5  8.9   22  77  2.0%  0.0% 0.0%
  control   50.1  8.6   23  78  1.3%  0.0% 0.0%
  movement  50.5  8.5   27  80  1.3%  0.0% 0.1%
  stamina   45.3 16.4   20  80  5.2%  0.4% 0.1%   (SP 62.2, 50–80; RP 31.0, 20–40)
  overall 49.6 sd 6.0 (30–66); age 21–38, mean 28.5; potential gap 2.2/rating
  throws L 28.3% R 71.7%; bats L 31.3% R 66.4% S 2.3%; SP 460, RP 540
  Other levels (3,000 each, hitter/pitcher overall): aaa 45.4/44.9, a 40.4/40.4, amateur 36.5/36.9.
  Potential gap: aaa ~6, a ~13, amateur ~16 points per rating.

Risks and decisions for you:
- Final level profiles: mlb mean 50 sd 8.5, age N(28.5, 3.5) in 21–40; aaa 45 / 8, N(25, 2.2) in 20–33; a 40 / 7.5, N(21.5, 1.6) in 18–26; amateur 36 / 7, ages weighted 18:30, 19:12, 20:13, 21:30, 22:15 (high school vs college).
- Other constants: TALENT_SHARE 0.6, so two hitting ratings correlate about 0.36. Speed, fielding and arm lean on talent less (loadings 0.5/0.7/0.6). POWER_TRADEOFF contact 0.65, avoidK 0.7. SP stamina N(62, 6) in 50–80, RP N(31, 5) in 20–40, mean shifted by 0.3 × (level mean − 50). Lefty pitchers 28%. Potential headroom = 2 points per year under 28, × projection N(1, 0.5) clamped 0–2.5, × a 0.5–1.5 per-rating factor, capped at 80.
- Determinism depends on call order: the Nth player from an rng depends on the N−1 calls before it. P6 should fork one rng per team or org (e.g. rng.fork("org:SEA")) so adding a team doesn't reshuffle everyone.
- Potential depends on age only, not on level. Average amateur potential is ~52, and a few reach 65–75. P14 may want more spread in projection (projectionSd) so draft classes have clearer stars and busts.
- 70+ runs 1–2.5% per rating. Fielding and arm sit at the high end because of the C/SS/CF/RF modifiers. If 70+ should be rarer, drop ratingSd to ~8.
- overall() still weights stamina for relievers, so RP overall comes out a few points under SP. That's a known P2 placeholder for P18.
- About 15% of hitters throw left. bats L ~33%, S ~5%.
- SP stamina floor is 50 at every level, including amateurs.
- Changing any name list changes which names a seed produces (not ratings). Changing any constant above changes ratings for every seed. That's fine until saves exist (P8).
- Random first+last combos can still match real people. That's acceptable for generic names.
- Disk: C: is low (4.7 GB) and N: is full.

Disk space: C: 4.7 GB free of 60.2 GB; M: 13.5 GB free of 157.6 GB; N: 0.0 GB free of 20.1 GB

Next piece (from PLAN.md): P4 — Plate appearance engine (hitter vs pitcher ratings → outcome) + stat-range tests

Your next commands:
1. cd M:\dev\baseball-gm-sim
2. git log --oneline -7
3. npm run sample
4. git push
```

---

## 2026-12-03 — P4 Plate appearance engine

```
Handoff — 2026-12-03 (P4)

Done. `npm run check` passes (lint, 130/130 unit, build, 1/1 e2e). `npm run sample:pa` ran; its output is below. Nothing pushed.

Where I didn't follow the prompt (and why):
- Extra export: plateAppearanceProbabilities(batter, pitcher, context) returns the exact outcome table. Tests use it for calibration, direction, plausibility and platoon, so those checks don't depend on sample noise. Sampled tests still cover calibration, direction and validity. Also exported: PA_RESULTS, BATTED_BALL_TYPES, OUTCOMES.
- Internally there are 12 outcomes, not 8: singles split into ground-ball singles (which include infield hits, so speed can help them) and air singles, and outs split by batted-ball type. One rng.next() per PA picks the outcome. Where the outcome has several batted-ball types, where u falls inside that outcome's slice picks the type, so it's still one draw.
- HR returns a battedBall (FB 75% / LD 25%). A home run is a ball in play, and P5 may want the type.
- BABIP target is .295, not ~.290. Sac flies and bunts aren't modelled (AB = PA - BB - HBP), and .295 is what gets AVG to .245 with K 22.5% / HR 3.0%.
- LEAGUE_BASELINE has a frozen `targets` field ({BABIP, AVG, OBP, SLG}) as well as the comment, so tests can read the targets. A new src/data/leagueBaseline.test.js checks the rates sum to 1 and the targets match.
- Platoon neutral point: league average sits midway between same- and opposite-handed. So an all-50 R batter vs an R pitcher lands a bit below baseline (.705 OPS vs .720), and vs an L pitcher a bit above (.734). The calibration tests average over both hands.
- Plausibility bounds are tested on exact probabilities, not samples (80 vs 20 is within .003 of the OBP bound, so sample noise would make a sampled check flaky).
- The hot path doesn't call validatePlayer (too slow for ~190k PAs). It checks type, bats/throws, that each rating it uses is a number from 20 to 80 (non-integers allowed, so P5 can pass fatigue-adjusted ratings), the rng and context.defense (a finite number > 0).

What changed:
- Baseline (src/data/leagueBaseline.js): frozen per-PA rates K .225, BB .085, HBP .011, HR .030, 1B .1435, 2B .044, 3B .004, OUT .4575 (sum 1). Out split GB .45 / FB .32 / LD .09 / PU .14. Batted-ball split per hit type. Derived target .245/.3175/.402, BABIP .295. Each number is commented as an approximate aggregate.
- Engine (src/sim/plateAppearance.js): resolvePlateAppearance(rng, batter, pitcher, context) → { result, battedBall }. Per outcome: logit(M) = logit(L) + batter shifts + pitcher shifts ± platoon. That's log5/odds ratio with each side's tendency set as a log-odds shift from league per 10 rating points, so 50 maps exactly to league. The defense multiplier goes on the four hits-on-BIP outcomes, then the table is normalized and drawn once. The method is explained in the header comment. All mappings are in the frozen PA_TENDENCIES, compiled into typed arrays at load. One scratch buffer is reused, and the result object is the only per-PA allocation. ~0.9M PAs/s on this machine (a 190k-PA season ≈ 0.2 s).
- Dev tool: scripts/sample-pa.js and "sample:pa". Args: [count] [seed], defaults 100000 "sample-p4". Each matchup alternates R/L pitchers. Not part of check.
- Tests: src/sim/plateAppearance.test.js (37 tests). src/data/leagueBaseline.test.js (5).
- Version: 0.4.0 in package.json, package-lock.json and SIM_VERSION. e2e expectation updated.
- Docs: P4 ticked, this entry.
Changed files: src/data/leagueBaseline.js, src/data/leagueBaseline.test.js, src/sim/plateAppearance.js, src/sim/plateAppearance.test.js, scripts/sample-pa.js, package.json, package-lock.json, src/sim/version.js, e2e/home.spec.js, docs/PLAN.md, docs/LOG.md

Tests:
- Unit: 130/130 passed (plateAppearance 37, leagueBaseline 5, generator 36, names 8, rng 24, player 19, version 1). Suite 3.7 s standalone, 4.7 s inside npm run check. The PA file takes ~1.4 s.
- End-to-end: 1/1 passed (Chromium)
- Other checks: lint clean, build OK, prettier --check clean, no Math.random or Date in src/sim/
- Not run: CI on GitHub (nothing pushed)

Sample (npm run sample:pa: seed "sample-p4", 100,000 PAs per matchup, half vs RHP and half vs LHP, batter bats R; batted-ball mix is a share of BIP incl. HR):
  B v P    AVG/OBP/SLG         K%     BB%     HR%   GB     FB     LD     PU
  50 v 50  .246/.319/.406   22.6%    8.5%    3.1%   38.7%  30.3%  21.0%   9.9%
  70 v 50  .301/.384/.532   17.0%   10.9%    4.5%   37.9%  30.4%  22.4%   9.3%
  50 v 70  .212/.273/.337   27.3%    6.8%    2.3%   39.5%  29.9%  20.3%  10.3%
  30 v 50  .198/.258/.307   28.7%    6.4%    2.1%   39.3%  29.9%  20.0%  10.7%
  80 v 20  .396/.500/.753    9.2%   16.0%    7.0%   36.0%  31.3%  24.3%   8.4%
  20 v 80  .138/.177/.200   39.4%    3.7%    1.1%   40.3%  29.6%  18.7%  11.4%
  600,000 PAs in 0.65 s: 922,139 PAs per second

Risks and decisions for you:
- Mapping strength (PA_TENDENCIES, log-odds per 10 points from 50): K avoidK -0.17 / stuff +0.14; BB eye +0.155 / control -0.125; HBP control -0.06; HR power +0.21 / movement -0.125; 2B power .07, contact .035, speed .02 / movement -.04, stuff -.015; 3B speed .25, power .035, contact .02 / movement -.03; GB singles contact .05, speed .055 / stuff -.02, movement -.03; air singles contact .055 / stuff -.03, movement -.02. Platoon ±: K .025, BB .025, HR .04, hits .015. Batter ratings weigh a bit more than pitcher ratings. Outs carry no shifts; they absorb changes through normalization.
- Why this strength: I first tried ~0.3 per 10 points. All-70 hitters then hit .366/.453/.657 and 80 vs 20 went .542/.642. The bounds below forced ~0.7× that. The cost: single-rating effects are moderate. avoidK 70 alone gives K 18.1%, stuff 70 alone 26.6%, power 70 alone HR 4.4%. Real elite players spread wider (K% ~10% to ~33%).
- Plausibility bounds (exact, platoon averaged): 80 vs 20 must stay at AVG ≤ .400, OBP ≤ .500, SLG ≤ .800, HR ≤ 10%, K ≥ 5%, BB ≤ 20%. 20 vs 80: K ≤ 45%, AVG ≥ .100, OBP ≥ .130, BB ≥ 2%. 80 vs 20 sits right at the bound (.393/.497 exact), so any across-the-board strengthening in P18 will trip the test. That's on purpose.
- P18 tuning I'd recommend: (1) Check season-level spreads against real ones once P7 runs full seasons. If K%/BB%/HR% spreads come out too narrow, put a compressive curve on the combined shift (e.g. C·tanh(s/C)). That allows a stronger linear core while still capping extremes. (2) The platoon gap is ~.029 OPS. Real averages are closer to .040–.050, larger for LHB, so try 1.5×. (3) The batted-ball mix at baseline is 39% GB / 30% FB / 21% LD / 10% PU. GB is a bit low against the rough ~43% real figure, and no rating tilts GB/FB yet (movement → ground balls would help P5 double plays). (4) Normalization side effects: raising contact also lowers K% slightly (22.1% at contact 70). That's small, but worth knowing.
- League totals: in real leagues ~55% of PAs have the platoon advantage, so seasons will run a hair above baseline (~+.003 OPS). Check in P7.
- context.defense > 1 means weaker defense (more hits). It multiplies the probability before normalization, not the odds. No upper bound.
- The scratch buffer lives at module level. That's safe because JS is single-threaded and each Web Worker gets its own module instance.
- Disk: C: is low (4.7 GB) and N: is full.

Disk space: C: 4.7 GB free of 60.2 GB; M: 13.5 GB free of 157.6 GB; N: 0.0 GB free of 20.1 GB

Next piece (from PLAN.md): P5 — Full game sim: innings, baserunning, pitcher fatigue, simple AI manager, box score

Your next commands:
1. cd M:\dev\baseball-gm-sim
2. git log --oneline -8
3. npm run sample:pa
4. git push
```
