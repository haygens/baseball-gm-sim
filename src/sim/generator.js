// Player generator: deterministic fictional hitters and pitchers at four
// talent levels, with rating distributions shaped like a real pro league.
//
// HIDDEN INFORMATION (CLAUDE.md Hard rule 2): everything this module creates
// in `true` and `potential` is hidden data for the sim and AI only.
//
// Determinism and RNG use:
// - Every call forks one child RNG ("player") from the rng passed in and then
//   advances that rng by exactly one draw, so consecutive calls on the same
//   rng give different players, whatever the options.
// - The child is split into named forks: "position", "hands", "age",
//   "ratings", "potential", "names" and "id". Each part of the player has its
//   own stream, so changing the name lists (or forcing a position or age)
//   never changes anyone's ratings stream.
//
// Rating model (for each rating r of a player):
//   value = levelMean + positionMod[r]
//           + levelSd * (L_r * T * z + sqrt(1 - (L_r * T)^2) * e_r)
// where z is ONE shared "talent" draw per player, e_r is independent noise,
// T = TALENT_SHARE and L_r = RATING_TALENT_LOADING[r]. The two weights keep
// each rating's spread at levelSd. Contact and avoidK replace part of their
// noise with -k * e_power (POWER_TRADEOFF), a mild power/contact trade-off.
// Results are rounded and clamped to 20–80; clamping is intended here.
// Pitcher stamina is drawn separately by role (STAMINA_PROFILES).

import {
  AGE_MAX,
  AGE_MIN,
  PLAYER_TYPES,
  POSITIONS_BY_TYPE,
  RATING_KEYS_BY_TYPE,
  RATING_MAX,
  RATING_MIN,
  createPlayer,
} from "./player.js";
import { generateName } from "./names.js";

export const LEVELS = Object.freeze(["mlb", "aaa", "a", "amateur"]);

/**
 * Talent and age profile of each level.
 * - ratingMean / ratingSd: centre and spread of each true rating before
 *   position modifiers (the 20–80 scale, 50 = big-league average).
 * - age: a normal distribution bounded to [min, max] (re-drawn when outside),
 *   or `weights` by exact age.
 */
export const LEVEL_PROFILES = Object.freeze({
  mlb: Object.freeze({
    ratingMean: 50,
    ratingSd: 8.5,
    age: Object.freeze({ mean: 28.5, sd: 3.5, min: 21, max: 40 }),
  }),
  aaa: Object.freeze({
    ratingMean: 45,
    ratingSd: 8,
    age: Object.freeze({ mean: 25, sd: 2.2, min: 20, max: 33 }),
  }),
  a: Object.freeze({
    ratingMean: 40,
    ratingSd: 7.5,
    age: Object.freeze({ mean: 21.5, sd: 1.6, min: 18, max: 26 }),
  }),
  amateur: Object.freeze({
    ratingMean: 36,
    ratingSd: 7,
    // High-school (18) and college (21–22) draftees dominate.
    age: Object.freeze({
      weights: Object.freeze({ 18: 30, 19: 12, 20: 13, 21: 30, 22: 15 }),
    }),
  }),
});

/** Share of each rating's variation that comes from the shared talent draw. */
export const TALENT_SHARE = 0.6;

/** How strongly each rating leans on the shared talent draw (0–1). */
export const RATING_TALENT_LOADING = Object.freeze({
  contact: 1,
  power: 1,
  eye: 1,
  avoidK: 1,
  speed: 0.5,
  fielding: 0.7,
  arm: 0.6,
  stuff: 1,
  control: 1,
  movement: 1,
});

/**
 * Mild trade-off: these ratings swap this share (k) of their own noise for
 * minus the power noise. Variance is preserved.
 */
export const POWER_TRADEOFF = Object.freeze({ contact: 0.65, avoidK: 0.7 });

/** Rating offsets (in points) by position. Missing keys are 0. */
export const POSITION_PROFILES = Object.freeze({
  C: Object.freeze({ fielding: 5, arm: 4, speed: -7, contact: -2, power: -1 }),
  "1B": Object.freeze({
    power: 5,
    contact: 1,
    eye: 1,
    fielding: -6,
    arm: -4,
    speed: -5,
  }),
  "2B": Object.freeze({
    fielding: 3,
    speed: 2,
    arm: -2,
    power: -3,
    contact: 1,
  }),
  "3B": Object.freeze({ arm: 5, fielding: 2, power: 2, speed: -2 }),
  SS: Object.freeze({ fielding: 6, arm: 4, speed: 3, power: -4, contact: -1 }),
  LF: Object.freeze({ power: 3, fielding: -2, arm: -1 }),
  CF: Object.freeze({ speed: 7, fielding: 5, arm: 1, power: -2 }),
  RF: Object.freeze({ arm: 5, power: 3, speed: -1 }),
  DH: Object.freeze({
    power: 6,
    contact: 1,
    eye: 1,
    fielding: -10,
    arm: -6,
    speed: -6,
  }),
  SP: Object.freeze({ stuff: -1, control: 1, movement: 1 }),
  RP: Object.freeze({ stuff: 2, control: -2, movement: -1 }),
});

/**
 * Pitcher stamina by role: bounded normal [min, max] (re-drawn when
 * outside, so nothing piles up at the bounds). The mean moves by
 * STAMINA_LEVEL_FACTOR * (levelMean - 50).
 */
export const STAMINA_PROFILES = Object.freeze({
  SP: Object.freeze({ mean: 62, sd: 6, min: 50, max: 80 }),
  RP: Object.freeze({ mean: 31, sd: 5, min: 20, max: 40 }),
});
export const STAMINA_LEVEL_FACTOR = 0.3;

/**
 * Relative frequency of each position when none is given, roughly matching
 * how often each appears on real rosters.
 */
export const POSITION_WEIGHTS = Object.freeze({
  hitter: Object.freeze({
    C: 15,
    "1B": 11,
    "2B": 11,
    "3B": 11,
    SS: 12,
    LF: 10,
    CF: 11,
    RF: 10,
    DH: 9,
  }),
  pitcher: Object.freeze({ SP: 45, RP: 55 }),
});

/**
 * Handedness shares.
 * - pitcherThrowsL: chance a pitcher throws left.
 * - hitterThrowsL: chance a hitter throws left, by position. Left-handed
 *   C, 2B, 3B and SS are almost unheard of.
 * - bats: chance of each batting side given the throwing hand.
 */
export const HANDEDNESS = Object.freeze({
  pitcherThrowsL: 0.28,
  hitterThrowsL: Object.freeze({
    C: 0.002,
    "1B": 0.4,
    "2B": 0.002,
    "3B": 0.002,
    SS: 0.002,
    LF: 0.3,
    CF: 0.25,
    RF: 0.2,
    DH: 0.3,
  }),
  bats: Object.freeze({
    hitter: Object.freeze({
      R: Object.freeze({ R: 0.69, L: 0.25, S: 0.06 }),
      L: Object.freeze({ L: 0.85, R: 0.1, S: 0.05 }),
    }),
    pitcher: Object.freeze({
      R: Object.freeze({ R: 0.88, L: 0.1, S: 0.02 }),
      L: Object.freeze({ L: 0.85, R: 0.13, S: 0.02 }),
    }),
  }),
});

/**
 * Potential (hidden ceiling). Expected headroom per rating is
 * max(0, peakAge - age) * pointsPerYear points, scaled by a
 * per-player "projection" draw (normal(1, projectionSd), clamped to
 * [0, projectionMax]) and a per-rating factor in [0.5, 1.5). Players at or
 * past peakAge get potential equal to true. Potential is capped at 80.
 */
export const POTENTIAL_PROFILE = Object.freeze({
  peakAge: 28,
  pointsPerYear: 2,
  projectionSd: 0.5,
  projectionMax: 2.5,
});

const UINT32 = 4294967296;
const BOUNDED_TRIES = 20;

function clamp(x, lo, hi) {
  return Math.min(hi, Math.max(lo, x));
}

/** Integer from a normal distribution, re-drawn until within [min, max]. */
function boundedNormalInt(rng, mean, sd, min, max) {
  let x = 0;
  for (let i = 0; i < BOUNDED_TRIES; i++) {
    x = Math.round(rng.normal(mean, sd));
    if (x >= min && x <= max) return x;
  }
  return clamp(x, min, max);
}

/** Key chosen with probability proportional to its weight (insertion order). */
function pickWeighted(rng, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * total;
  for (const [key, w] of entries) {
    roll -= w;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

function checkOptions(rng, options) {
  if (
    !rng ||
    typeof rng.fork !== "function" ||
    typeof rng.next !== "function"
  ) {
    throw new TypeError("generatePlayer(rng, options) needs a seeded RNG");
  }
  if (options === null || typeof options !== "object") {
    throw new TypeError("generatePlayer: options must be an object");
  }
  const { type, position, level = "mlb", age, id } = options;
  if (!PLAYER_TYPES.includes(type)) {
    throw new TypeError(
      `generatePlayer: type must be one of ${PLAYER_TYPES.join(", ")}, got ${String(type)}`,
    );
  }
  if (position !== undefined && !POSITIONS_BY_TYPE[type].includes(position)) {
    throw new TypeError(
      `generatePlayer: position for a ${type} must be one of ${POSITIONS_BY_TYPE[type].join(", ")}, got ${String(position)}`,
    );
  }
  if (!LEVELS.includes(level)) {
    throw new TypeError(
      `generatePlayer: level must be one of ${LEVELS.join(", ")}, got ${String(level)}`,
    );
  }
  if (
    age !== undefined &&
    (!Number.isInteger(age) || age < AGE_MIN || age > AGE_MAX)
  ) {
    throw new TypeError(
      `generatePlayer: age must be an integer ${AGE_MIN}–${AGE_MAX}, got ${String(age)}`,
    );
  }
  if (id !== undefined && (typeof id !== "string" || id.trim() === "")) {
    throw new TypeError("generatePlayer: id must be a non-empty string");
  }
  return { type, position, level, age, id };
}

function drawAge(rng, ageProfile) {
  if (ageProfile.weights) return Number(pickWeighted(rng, ageProfile.weights));
  const min = Math.max(AGE_MIN, ageProfile.min);
  const max = Math.min(AGE_MAX, ageProfile.max);
  return boundedNormalInt(rng, ageProfile.mean, ageProfile.sd, min, max);
}

function drawHands(rng, type, position) {
  const pThrowsL =
    type === "pitcher"
      ? HANDEDNESS.pitcherThrowsL
      : HANDEDNESS.hitterThrowsL[position];
  const throws = rng.chance(pThrowsL) ? "L" : "R";
  const bats = pickWeighted(rng, HANDEDNESS.bats[type][throws]);
  return { bats, throws };
}

function drawRatings(rng, type, position, profile) {
  const keys = RATING_KEYS_BY_TYPE[type];
  const mods = POSITION_PROFILES[position];
  const talent = rng.normal();
  // Draw every noise term first, in a fixed order, so the stream is stable.
  const noise = {};
  for (const key of keys) noise[key] = rng.normal();

  const ratings = {};
  for (const key of keys) {
    if (key === "stamina") continue;
    const k = POWER_TRADEOFF[key] ?? 0;
    const e =
      k > 0 && "power" in noise
        ? Math.sqrt(1 - k * k) * noise[key] - k * noise.power
        : noise[key];
    const t = RATING_TALENT_LOADING[key] * TALENT_SHARE;
    const z = t * talent + Math.sqrt(1 - t * t) * e;
    const value = profile.ratingMean + (mods[key] ?? 0) + profile.ratingSd * z;
    ratings[key] = clamp(Math.round(value), RATING_MIN, RATING_MAX);
  }

  if (keys.includes("stamina")) {
    const s = STAMINA_PROFILES[position];
    const mean = s.mean + STAMINA_LEVEL_FACTOR * (profile.ratingMean - 50);
    // Stamina has its own stream; its noise slot above is drawn but unused.
    const staminaRng = rng.fork("stamina");
    ratings.stamina = boundedNormalInt(staminaRng, mean, s.sd, s.min, s.max);
  }

  // Return keys in the model's order.
  return Object.fromEntries(keys.map((key) => [key, ratings[key]]));
}

function drawPotential(rng, trueRatings, age) {
  const p = POTENTIAL_PROFILE;
  const headroom = Math.max(0, p.peakAge - age) * p.pointsPerYear;
  const projection = clamp(rng.normal(1, p.projectionSd), 0, p.projectionMax);
  const potential = {};
  for (const [key, value] of Object.entries(trueRatings)) {
    const factor = rng.float(0.5, 1.5);
    const gap = Math.round(headroom * projection * factor);
    potential[key] = clamp(value + gap, value, RATING_MAX);
  }
  return potential;
}

function makeId(rng) {
  const hex = () =>
    Math.floor(rng.next() * UINT32)
      .toString(16)
      .padStart(8, "0");
  return `p_${hex()}${hex()}`;
}

/**
 * Generates one fictional player, valid under player.js.
 * @param {ReturnType<import("./rng.js").createRng>} rng seeded RNG; advanced
 *   by exactly one draw per call
 * @param {{ type: "hitter"|"pitcher", position?: string,
 *           level?: "mlb"|"aaa"|"a"|"amateur", age?: number,
 *           id?: string }} options
 * @returns {import("./player.js").Player}
 */
export function generatePlayer(rng, options) {
  const opts = checkOptions(rng, options ?? {});
  const base = rng.fork("player");
  rng.next();

  const profile = LEVEL_PROFILES[opts.level];
  const position =
    opts.position ??
    pickWeighted(base.fork("position"), POSITION_WEIGHTS[opts.type]);
  const { bats, throws } = drawHands(base.fork("hands"), opts.type, position);
  const age = opts.age ?? drawAge(base.fork("age"), profile.age);
  const trueRatings = drawRatings(
    base.fork("ratings"),
    opts.type,
    position,
    profile,
  );
  const potential = drawPotential(base.fork("potential"), trueRatings, age);
  const { firstName, lastName } = generateName(base.fork("names"));
  const id = opts.id ?? makeId(base.fork("id"));

  return createPlayer({
    id,
    firstName,
    lastName,
    age,
    bats,
    throws,
    type: opts.type,
    position,
    true: trueRatings,
    potential,
  });
}
