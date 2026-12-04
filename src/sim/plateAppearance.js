// Plate appearance engine: resolves one plate appearance (PA) from a batter's
// and a pitcher's HIDDEN true ratings (Hard rule 2: the results are public,
// the ratings that drive them are not). Pure and deterministic: the only
// randomness is ONE rng.next() draw per PA (Hard rule 1).
//
// ---------------------------------------------------------------------------
// METHOD: odds ratio (log5), then normalize
//
// Internally a PA has 12 outcomes (OUTCOMES below): K, BB, HBP, HR, 3B, 2B,
// ground-ball singles (incl. infield hits), other singles, and outs split by
// batted-ball type. Each has a league rate L from src/data/leagueBaseline.js.
//
// 1. Tendencies. Each rating moves a player's own rate for an outcome on the
//    log-odds scale, relative to the league rate:
//        logit(B) = logit(L) + sum over batter ratings of  w * (r - 50) / 10
//        logit(P) = logit(L) + sum over pitcher ratings of w * (r - 50) / 10
//    (logit(x) = ln(x / (1 - x)); w comes from PA_TENDENCIES.) A rating of
//    50 adds nothing, so an all-50 player's tendency is exactly the league
//    rate.
// 2. Odds ratio (log5): the matchup's odds are the batter's odds times the
//    pitcher's odds divided by the league odds:
//        odds(M) = odds(B) * odds(P) / odds(L)
//    On the log-odds scale this is simply
//        logit(M) = logit(L) + batter shifts + pitcher shifts + platoon shift
//    which is what the code computes (one exp per outcome).
// 3. The defense modifier multiplies the four hits-on-balls-in-play outcomes.
// 4. Normalize: each outcome was combined on its own, so the 12 values need
//    not sum to 1; divide by their sum. All-50 vs all-50 with no platoon
//    shift sums to exactly 1, so it reproduces the baseline exactly. Because
//    normalizing scales the other outcomes together, a pitcher who adds
//    strikeouts takes them proportionally from everything else, so BABIP
//    stays about the same.
// 5. Draw: one u = rng.next() picks the outcome from the cumulative table.
//    Where an outcome has several batted-ball types (doubles, HR, ...), the
//    position of u inside that outcome's slice picks the type from the
//    baseline's fixed split. That keeps it to one draw per PA.
//
// PLATOON: opposite-handed matchups (L vs R) add the PA_TENDENCIES platoon
// shift, same-handed matchups subtract it. A switch hitter always bats from
// the opposite side. So league average sits midway between the two; the
// all-50 baseline is the average of the same- and opposite-handed tables.
// ---------------------------------------------------------------------------

import { LEAGUE_BASELINE } from "../data/leagueBaseline.js";

/** Public results. */
export const PA_RESULTS = Object.freeze([
  "K",
  "BB",
  "HBP",
  "1B",
  "2B",
  "3B",
  "HR",
  "OUT",
]);

/** Batted-ball types for balls in play (HR included). */
export const BATTED_BALL_TYPES = Object.freeze(["GB", "FB", "LD", "PU"]);

/** Internal outcomes, in table order. */
export const OUTCOMES = Object.freeze([
  "K",
  "BB",
  "HBP",
  "HR",
  "3B",
  "2B",
  "1B_GB", // ground-ball singles, including infield hits
  "1B_AIR", // line-drive, fly-ball and popup singles
  "OUT_GB",
  "OUT_FB",
  "OUT_LD",
  "OUT_PU",
]);

/**
 * Rating → tendency mapping, in log-odds per 10 rating points away from 50
 * (see the METHOD block). Positive = more of that outcome. `platoon` is the
 * shift for an opposite-handed matchup; same-handed gets the negative.
 * Outcomes not listed (the outs) have no shifts: they absorb the change
 * through normalization. This is the one place P18 tunes the engine.
 *
 * Strength chosen: the main effects (K, BB, HR) move 0.125–0.21 log-odds per
 * 10 points; hits on balls in play move ~0.05 per rating involved. Batter
 * ratings weigh a little more than pitcher ratings. This keeps the extremes
 * plausible (80 vs 20 tops out near .393/.497/.749, 20 vs 80 at ~40% K)
 * while an all-70 hitter vs an average pitcher hits ~.302/.386/.530. The
 * platoon gap is ~.030 OPS. See the P4 Handoff in docs/LOG.md for the grid.
 */
export const PA_TENDENCIES = deepFreeze({
  K: { batter: { avoidK: -0.17 }, pitcher: { stuff: 0.14 }, platoon: -0.025 },
  BB: { batter: { eye: 0.155 }, pitcher: { control: -0.125 }, platoon: 0.025 },
  HBP: { batter: {}, pitcher: { control: -0.06 }, platoon: 0 },
  HR: { batter: { power: 0.21 }, pitcher: { movement: -0.125 }, platoon: 0.04 },
  "3B": {
    batter: { speed: 0.25, power: 0.035, contact: 0.02 },
    pitcher: { movement: -0.03 },
    platoon: 0.015,
  },
  "2B": {
    batter: { power: 0.07, contact: 0.035, speed: 0.02 },
    pitcher: { movement: -0.04, stuff: -0.015 },
    platoon: 0.015,
  },
  "1B_GB": {
    batter: { contact: 0.05, speed: 0.055 },
    pitcher: { stuff: -0.02, movement: -0.03 },
    platoon: 0.015,
  },
  "1B_AIR": {
    batter: { contact: 0.055 },
    pitcher: { stuff: -0.03, movement: -0.02 },
    platoon: 0.015,
  },
});

function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") deepFreeze(value);
  }
  return Object.freeze(obj);
}

// ---------------------------------------------------------------------------
// Tables built once at module load.

const N = OUTCOMES.length;
const IDX = Object.fromEntries(OUTCOMES.map((o, i) => [o, i]));
const RESULT_OF = OUTCOMES.map((o) => o.split("_")[0]); // "OUT_GB" → "OUT"
const BIP_HIT = new Uint8Array(N); // 1 for hits on balls in play
for (const o of ["3B", "2B", "1B_GB", "1B_AIR"]) BIP_HIT[IDX[o]] = 1;

function leagueRates() {
  const { rates, outBattedBall, hitBattedBall } = LEAGUE_BASELINE;
  const gbShare = hitBattedBall["1B"].GB;
  return {
    K: rates.K,
    BB: rates.BB,
    HBP: rates.HBP,
    HR: rates.HR,
    "3B": rates["3B"],
    "2B": rates["2B"],
    "1B_GB": rates["1B"] * gbShare,
    "1B_AIR": rates["1B"] * (1 - gbShare),
    OUT_GB: rates.OUT * outBattedBall.GB,
    OUT_FB: rates.OUT * outBattedBall.FB,
    OUT_LD: rates.OUT * outBattedBall.LD,
    OUT_PU: rates.OUT * outBattedBall.PU,
  };
}

const LEAGUE = leagueRates();
const LEAGUE_LOGIT = Float64Array.from(OUTCOMES, (o) =>
  Math.log(LEAGUE[o] / (1 - LEAGUE[o])),
);

// Batted-ball type of each outcome, as a cumulative split. One entry means
// the type is fixed; null means no ball in play.
function battedBallSplits() {
  const { hitBattedBall } = LEAGUE_BASELINE;
  const cumulative = (shares) => {
    const types = [];
    const cum = [];
    let sum = 0;
    for (const t of BATTED_BALL_TYPES) {
      if (shares[t] > 0) {
        sum += shares[t];
        types.push(t);
        cum.push(sum);
      }
    }
    return { types, cum: cum.map((c) => c / sum) };
  };
  const single = hitBattedBall["1B"];
  return OUTCOMES.map((o) => {
    if (o === "K" || o === "BB" || o === "HBP") return null;
    if (o === "1B_GB") return { types: ["GB"], cum: [1] };
    if (o === "1B_AIR") {
      return cumulative({ ...single, GB: 0 });
    }
    if (o.startsWith("OUT_")) return { types: [o.slice(4)], cum: [1] };
    return cumulative(hitBattedBall[o]);
  });
}

const TYPE_SPLIT = battedBallSplits();

// Mapping flattened into parallel arrays for the hot path.
function compileTendencies() {
  const bOut = [];
  const bKey = [];
  const bW = [];
  const pOut = [];
  const pKey = [];
  const pW = [];
  const platoon = new Float64Array(N);
  for (const [outcome, spec] of Object.entries(PA_TENDENCIES)) {
    const i = IDX[outcome];
    if (i === undefined) {
      throw new Error(`PA_TENDENCIES: unknown outcome "${outcome}"`);
    }
    for (const [key, w] of Object.entries(spec.batter)) {
      bOut.push(i);
      bKey.push(key);
      bW.push(w / 10);
    }
    for (const [key, w] of Object.entries(spec.pitcher)) {
      pOut.push(i);
      pKey.push(key);
      pW.push(w / 10);
    }
    platoon[i] = spec.platoon;
  }
  return {
    bOut: Uint8Array.from(bOut),
    bKey,
    bW: Float64Array.from(bW),
    pOut: Uint8Array.from(pOut),
    pKey,
    pW: Float64Array.from(pW),
    platoon,
  };
}

const T = compileTendencies();
const BATTER_KEYS = [...new Set(T.bKey)];
const PITCHER_KEYS = [...new Set(T.pKey)];

// Scratch buffer reused by every call (the sim is single-threaded).
const scratch = new Float64Array(N);

// ---------------------------------------------------------------------------
// Validation

function checkRatings(player, keys, label) {
  const r = player.true;
  if (r === null || typeof r !== "object") {
    throw new TypeError(`${label}.true must be an object of ratings`);
  }
  for (let i = 0; i < keys.length; i++) {
    const v = r[keys[i]];
    if (typeof v !== "number" || !(v >= 20 && v <= 80)) {
      throw new TypeError(
        `${label}.true.${keys[i]} must be a rating from 20 to 80, got ${v}`,
      );
    }
  }
}

function checkInputs(batter, pitcher, context) {
  if (batter === null || typeof batter !== "object") {
    throw new TypeError("resolvePlateAppearance: batter must be a player");
  }
  if (pitcher === null || typeof pitcher !== "object") {
    throw new TypeError("resolvePlateAppearance: pitcher must be a player");
  }
  if (batter.type !== "hitter") {
    throw new TypeError(
      `resolvePlateAppearance: batter must be a hitter, got type ${JSON.stringify(batter.type)}`,
    );
  }
  if (pitcher.type !== "pitcher") {
    throw new TypeError(
      `resolvePlateAppearance: pitcher must be a pitcher, got type ${JSON.stringify(pitcher.type)}`,
    );
  }
  if (batter.bats !== "L" && batter.bats !== "R" && batter.bats !== "S") {
    throw new TypeError(
      `resolvePlateAppearance: batter.bats must be L, R or S, got ${JSON.stringify(batter.bats)}`,
    );
  }
  if (pitcher.throws !== "L" && pitcher.throws !== "R") {
    throw new TypeError(
      `resolvePlateAppearance: pitcher.throws must be L or R, got ${JSON.stringify(pitcher.throws)}`,
    );
  }
  checkRatings(batter, BATTER_KEYS, "batter");
  checkRatings(pitcher, PITCHER_KEYS, "pitcher");
  if (context === null || typeof context !== "object") {
    throw new TypeError("resolvePlateAppearance: context must be an object");
  }
  const d = context.defense;
  if (d !== undefined && !(typeof d === "number" && d > 0 && d < Infinity)) {
    throw new TypeError(
      `resolvePlateAppearance: context.defense must be a positive number, got ${d}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Core

/** Fills `out` with unnormalized weights and returns their sum. */
function fillWeights(out, batter, pitcher, defense) {
  for (let i = 0; i < N; i++) out[i] = LEAGUE_LOGIT[i];

  const br = batter.true;
  for (let j = 0; j < T.bW.length; j++) {
    out[T.bOut[j]] += T.bW[j] * (br[T.bKey[j]] - 50);
  }
  const pr = pitcher.true;
  for (let j = 0; j < T.pW.length; j++) {
    out[T.pOut[j]] += T.pW[j] * (pr[T.pKey[j]] - 50);
  }

  // Switch hitters bat from the side opposite the pitcher.
  const sign = batter.bats === "S" || batter.bats !== pitcher.throws ? 1 : -1;

  let sum = 0;
  for (let i = 0; i < N; i++) {
    const z = out[i] + sign * T.platoon[i];
    let p = 1 / (1 + Math.exp(-z));
    if (BIP_HIT[i] === 1) p *= defense;
    out[i] = p;
    sum += p;
  }
  return sum;
}

/**
 * Resolves one plate appearance.
 * @param {{ next(): number }} rng seeded RNG from src/sim/rng.js
 * @param {object} batter a hitter (player model from src/sim/player.js)
 * @param {object} pitcher a pitcher
 * @param {{ defense?: number }} [context] defense: multiplier on hits on
 *   balls in play (1 = average; above 1 = weaker defense, more hits).
 *   Unknown keys are ignored.
 * @returns {{ result: "K"|"BB"|"HBP"|"1B"|"2B"|"3B"|"HR"|"OUT",
 *             battedBall: "GB"|"FB"|"LD"|"PU"|null }}
 */
export function resolvePlateAppearance(rng, batter, pitcher, context = {}) {
  if (
    rng === null ||
    typeof rng !== "object" ||
    typeof rng.next !== "function"
  ) {
    throw new TypeError("resolvePlateAppearance: rng must be a seeded RNG");
  }
  checkInputs(batter, pitcher, context);
  const sum = fillWeights(scratch, batter, pitcher, context.defense ?? 1);

  const target = rng.next() * sum;
  let i = 0;
  let before = 0;
  while (i < N - 1 && target >= before + scratch[i]) {
    before += scratch[i];
    i++;
  }

  const split = TYPE_SPLIT[i];
  let battedBall = null;
  if (split !== null) {
    const { types, cum } = split;
    if (types.length === 1) {
      battedBall = types[0];
    } else {
      const frac = (target - before) / scratch[i];
      let k = 0;
      while (k < types.length - 1 && frac >= cum[k]) k++;
      battedBall = types[k];
    }
  }
  return { result: RESULT_OF[i], battedBall };
}

/**
 * Exact outcome probabilities for a matchup (for tests and tools; allocates).
 * Same inputs and validation as resolvePlateAppearance, no rng.
 * @returns {{ outcomes: Record<string, number>,
 *             results: Record<string, number> }}
 *   outcomes: the 12 internal outcomes; results: grouped by public result.
 *   Each sums to 1.
 */
export function plateAppearanceProbabilities(batter, pitcher, context = {}) {
  checkInputs(batter, pitcher, context);
  const w = new Float64Array(N);
  const sum = fillWeights(w, batter, pitcher, context.defense ?? 1);
  const outcomes = {};
  const results = Object.fromEntries(PA_RESULTS.map((r) => [r, 0]));
  for (let i = 0; i < N; i++) {
    const p = w[i] / sum;
    outcomes[OUTCOMES[i]] = p;
    results[RESULT_OF[i]] += p;
  }
  return { outcomes, results };
}
