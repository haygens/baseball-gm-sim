// Dev tool: simulate plate appearances for a grid of matchups with a fixed
// seed and print a slash line, rates and batted-ball mix for each, for
// tuning PA_TENDENCIES in src/sim/plateAppearance.js.
// Usage: npm run sample:pa [-- count [seed]]   (defaults: 100000 "sample-p4")
// Not part of `npm run check`.
//
// Each matchup splits its PAs evenly between a right-handed pitcher and a
// left-handed one (the batter bats R), so platoon effects average out.

import { resolvePlateAppearance } from "../src/sim/plateAppearance.js";
import { createRng } from "../src/sim/rng.js";
import { LEAGUE_BASELINE } from "../src/data/leagueBaseline.js";

const [countArg = "100000", seed = "sample-p4"] = process.argv.slice(2);
const count = Number(countArg);
if (!Number.isInteger(count) || count < 2) {
  console.error(`count must be an integer of at least 2, got ${countArg}`);
  process.exit(1);
}

function hitter(r, bats = "R") {
  return {
    type: "hitter",
    bats,
    true: {
      contact: r,
      power: r,
      eye: r,
      avoidK: r,
      speed: r,
      fielding: r,
      arm: r,
    },
  };
}

function pitcher(r, throws = "R") {
  return {
    type: "pitcher",
    throws,
    true: { stuff: r, control: r, movement: r, stamina: r },
  };
}

const MATCHUPS = [
  [50, 50],
  [70, 50],
  [50, 70],
  [30, 50],
  [80, 20],
  [20, 80],
];

const pct = (x) => `${(100 * x).toFixed(1)}%`.padStart(6);
const rate = (x) => x.toFixed(3).replace(/^0/, "");

function run(batterRating, pitcherRating, rng) {
  const batter = hitter(batterRating);
  const pitchers = [pitcher(pitcherRating, "R"), pitcher(pitcherRating, "L")];
  const n = {};
  const bb = { GB: 0, FB: 0, LD: 0, PU: 0 };
  for (let i = 0; i < count; i++) {
    const { result, battedBall } = resolvePlateAppearance(
      rng,
      batter,
      pitchers[i & 1],
    );
    n[result] = (n[result] ?? 0) + 1;
    if (battedBall) bb[battedBall]++;
  }
  const c = (k) => n[k] ?? 0;
  const ab = count - c("BB") - c("HBP");
  const h = c("1B") + c("2B") + c("3B") + c("HR");
  const tb = c("1B") + 2 * c("2B") + 3 * c("3B") + 4 * c("HR");
  const bip = bb.GB + bb.FB + bb.LD + bb.PU;
  return [
    `${String(batterRating).padStart(2)} v ${String(pitcherRating).padStart(2)}`,
    `${rate(h / ab)}/${rate((h + c("BB") + c("HBP")) / count)}/${rate(tb / ab)}`,
    pct(c("K") / count),
    pct(c("BB") / count),
    pct(c("HR") / count),
    `${pct(bb.GB / bip)} ${pct(bb.FB / bip)} ${pct(bb.LD / bip)} ${pct(bb.PU / bip)}`,
  ].join("  ");
}

const t = LEAGUE_BASELINE.targets;
console.log(
  `sample:pa  seed "${seed}", ${count.toLocaleString("en-US")} PAs per matchup`,
);
console.log(
  `baseline target ${rate(t.AVG)}/${rate(t.OBP)}/${rate(t.SLG)}, K ${pct(LEAGUE_BASELINE.rates.K).trim()}, BB ${pct(LEAGUE_BASELINE.rates.BB).trim()}, HR ${pct(LEAGUE_BASELINE.rates.HR).trim()}`,
);
console.log(
  "B v P    AVG/OBP/SLG         K%     BB%     HR%   GB     FB     LD     PU  (of BIP incl. HR)",
);

const rng = createRng(seed);
const start = performance.now();
for (const [b, p] of MATCHUPS) console.log(run(b, p, rng));
const seconds = (performance.now() - start) / 1000;
const total = count * MATCHUPS.length;
console.log(
  `${total.toLocaleString("en-US")} PAs in ${seconds.toFixed(2)} s: ${Math.round(total / seconds).toLocaleString("en-US")} PAs per second`,
);
