// Player data model.
//
// ---------------------------------------------------------------------------
// HIDDEN INFORMATION (CLAUDE.md Hard rule 2)
// `player.true` and `player.potential` are the HIDDEN true ratings. They are
// for the sim engine and AI decisions only. They must NEVER reach the UI,
// except behind the debug flag (off by default). The UI shows only scouted
// estimates (scouting arrives in P13). The same applies to anything computed
// from them, such as overall().
// ---------------------------------------------------------------------------
//
// Players are plain JSON-serializable objects (no classes, no methods), so
// saves and Web Worker messages stay simple.

/**
 * @typedef {"hitter" | "pitcher"} PlayerType
 * @typedef {"C"|"1B"|"2B"|"3B"|"SS"|"LF"|"CF"|"RF"|"DH"} HitterPosition
 * @typedef {"SP"|"RP"} PitcherPosition
 *
 * Integers on the 20–80 scouting scale (50 = big-league average).
 * @typedef {{ contact: number, power: number, eye: number, avoidK: number,
 *             speed: number, fielding: number, arm: number }} HitterRatings
 * @typedef {{ stuff: number, control: number, movement: number,
 *             stamina: number }} PitcherRatings
 *
 * @typedef {Object} Player
 * @property {string} id         unique, non-empty
 * @property {string} firstName  non-empty (placeholder until P3 generates names)
 * @property {string} lastName   non-empty
 * @property {number} age        integer, AGE_MIN..AGE_MAX
 * @property {"L"|"R"|"S"} bats
 * @property {"L"|"R"} throws
 * @property {PlayerType} type
 * @property {HitterPosition | PitcherPosition} position  must match type
 * @property {HitterRatings | PitcherRatings} true       HIDDEN. Keys must match type.
 * @property {HitterRatings | PitcherRatings} potential  HIDDEN. Same keys; each >= true.
 */

export const RATING_MIN = 20;
export const RATING_MAX = 80;

// Sanity bounds for age. Not a game rule; wide enough for draftees and
// veterans. P3/P10 may tighten them.
export const AGE_MIN = 16;
export const AGE_MAX = 50;

export const PLAYER_TYPES = Object.freeze(["hitter", "pitcher"]);
export const BATS = Object.freeze(["L", "R", "S"]);
export const THROWS = Object.freeze(["L", "R"]);

export const HITTER_POSITIONS = Object.freeze([
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "LF",
  "CF",
  "RF",
  "DH",
]);
export const PITCHER_POSITIONS = Object.freeze(["SP", "RP"]);

export const HITTER_RATING_KEYS = Object.freeze([
  "contact",
  "power",
  "eye",
  "avoidK",
  "speed",
  "fielding",
  "arm",
]);
export const PITCHER_RATING_KEYS = Object.freeze([
  "stuff",
  "control",
  "movement",
  "stamina",
]);

/** Positions allowed for each player type. */
export const POSITIONS_BY_TYPE = Object.freeze({
  hitter: HITTER_POSITIONS,
  pitcher: PITCHER_POSITIONS,
});

/** Rating keys for each player type. */
export const RATING_KEYS_BY_TYPE = Object.freeze({
  hitter: HITTER_RATING_KEYS,
  pitcher: PITCHER_RATING_KEYS,
});

/** Every top-level field a player has. Unknown fields are rejected. */
export const PLAYER_FIELDS = Object.freeze([
  "id",
  "firstName",
  "lastName",
  "age",
  "bats",
  "throws",
  "type",
  "position",
  "true",
  "potential",
]);

/**
 * Weights for overall(). Each set sums to 1. Placeholder values; P18 may
 * tune them.
 */
export const OVERALL_WEIGHTS = Object.freeze({
  hitter: Object.freeze({
    contact: 0.25,
    power: 0.2,
    eye: 0.15,
    avoidK: 0.1,
    speed: 0.1,
    fielding: 0.12,
    arm: 0.08,
  }),
  pitcher: Object.freeze({
    stuff: 0.35,
    control: 0.25,
    movement: 0.25,
    stamina: 0.15,
  }),
});

function isPlainObject(x) {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

function isNonEmptyString(x) {
  return typeof x === "string" && x.trim().length > 0;
}

function describe(value) {
  if (typeof value === "string") return JSON.stringify(value);
  if (value === null) return "null";
  if (typeof value === "object")
    return Array.isArray(value) ? "array" : "object";
  return String(value);
}

function checkRatings(problems, label, ratings, keys) {
  if (!isPlainObject(ratings)) {
    problems.push(`${label} must be an object of ratings`);
    return false;
  }
  for (const key of keys) {
    if (!(key in ratings)) {
      problems.push(`${label}.${key} is missing`);
      continue;
    }
    const v = ratings[key];
    if (!Number.isInteger(v)) {
      problems.push(`${label}.${key} must be an integer, got ${describe(v)}`);
    } else if (v < RATING_MIN || v > RATING_MAX) {
      problems.push(
        `${label}.${key} must be ${RATING_MIN}–${RATING_MAX}, got ${v}`,
      );
    }
  }
  for (const key of Object.keys(ratings)) {
    if (!keys.includes(key)) {
      problems.push(`${label}.${key} is not a rating for this player type`);
    }
  }
  return true;
}

/**
 * Checks a player against the model.
 * @param {unknown} player
 * @returns {string[]} problems; an empty list means valid
 */
export function validatePlayer(player) {
  if (!isPlainObject(player)) return ["player must be an object"];
  const problems = [];

  for (const key of Object.keys(player)) {
    if (!PLAYER_FIELDS.includes(key)) problems.push(`unknown field "${key}"`);
  }

  for (const key of ["id", "firstName", "lastName"]) {
    if (!isNonEmptyString(player[key])) {
      problems.push(`${key} must be a non-empty string`);
    }
  }

  if (!Number.isInteger(player.age)) {
    problems.push(`age must be an integer, got ${describe(player.age)}`);
  } else if (player.age < AGE_MIN || player.age > AGE_MAX) {
    problems.push(`age must be ${AGE_MIN}–${AGE_MAX}, got ${player.age}`);
  }

  if (!BATS.includes(player.bats)) {
    problems.push(
      `bats must be one of ${BATS.join(", ")}, got ${describe(player.bats)}`,
    );
  }
  if (!THROWS.includes(player.throws)) {
    problems.push(
      `throws must be one of ${THROWS.join(", ")}, got ${describe(player.throws)}`,
    );
  }

  if (!PLAYER_TYPES.includes(player.type)) {
    problems.push(
      `type must be one of ${PLAYER_TYPES.join(", ")}, got ${describe(player.type)}`,
    );
    // Position and rating checks depend on the type; stop here.
    return problems;
  }

  const positions = POSITIONS_BY_TYPE[player.type];
  if (!positions.includes(player.position)) {
    problems.push(
      `position for a ${player.type} must be one of ${positions.join(", ")}, got ${describe(player.position)}`,
    );
  }

  const keys = RATING_KEYS_BY_TYPE[player.type];
  const trueOk = checkRatings(problems, "true", player.true, keys);
  const potOk = checkRatings(problems, "potential", player.potential, keys);

  if (trueOk && potOk) {
    for (const key of keys) {
      const t = player.true[key];
      const p = player.potential[key];
      if (Number.isInteger(t) && Number.isInteger(p) && p < t) {
        problems.push(
          `potential.${key} (${p}) must not be below true.${key} (${t})`,
        );
      }
    }
  }

  return problems;
}

/**
 * Validates the fields and returns a new plain (not frozen) player object.
 * Nothing is clamped or defaulted: any problem throws.
 * @param {Player} fields
 * @returns {Player}
 * @throws {Error} listing every problem found
 */
export function createPlayer(fields) {
  const problems = validatePlayer(fields);
  if (problems.length > 0) {
    throw new Error(`Invalid player:\n- ${problems.join("\n- ")}`);
  }
  const keys = RATING_KEYS_BY_TYPE[fields.type];
  const copyRatings = (r) => Object.fromEntries(keys.map((k) => [k, r[k]]));
  return {
    id: fields.id,
    firstName: fields.firstName,
    lastName: fields.lastName,
    age: fields.age,
    bats: fields.bats,
    throws: fields.throws,
    type: fields.type,
    position: fields.position,
    true: copyRatings(fields.true),
    potential: copyRatings(fields.potential),
  };
}

/**
 * HIDDEN DATA — for sim and AI use only. Never show this in the UI except
 * behind the debug flag (Hard rule 2).
 *
 * Overall rating: weighted average of the player's TRUE ratings using
 * OVERALL_WEIGHTS for the player's type, rounded to the nearest integer.
 * Placeholder formula; P18 may tune it. Because the weights sum to 1 and
 * every rating is 20–80, the result is always 20–80.
 * @param {Player} player a valid player
 * @returns {number}
 */
export function overall(player) {
  const weights = OVERALL_WEIGHTS[player.type];
  if (!weights) {
    throw new TypeError(
      `overall(): unknown player type ${describe(player.type)}`,
    );
  }
  let sum = 0;
  for (const [key, w] of Object.entries(weights)) sum += w * player.true[key];
  return Math.round(sum);
}
