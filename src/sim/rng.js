// Seeded random number generator. ALL randomness in src/sim/ goes through
// this module (CLAUDE.md Hard rule 1). Same seed = same sequence, on every
// machine and browser.
//
// Algorithm: sfc32 ("Small Fast Counting", Chris Doty-Humphrey, from the
// PractRand suite). Why sfc32 rather than mulberry32:
// - 128 bits of state instead of 32, so streams from many forks are very
//   unlikely to overlap, and every 32-bit output value can occur;
// - it passes PractRand and BigCrush; mulberry32 has known weaknesses;
// - the built-in counter guarantees a minimum period of 2^32 from any state
//   (expected period ~2^127), and it uses only 32-bit integer maths, so it
//   is fast and identical in every JS engine.
//
// Seeding:
// - A number seed must be a finite integer; it is reduced to 32 bits with
//   `seed >>> 0` (so seeds that differ by a multiple of 2^32 collide).
// - A string seed is hashed to 32 bits with FNV-1a (32-bit) over its UTF-16
//   code units, prefixed with "s:" so the string "1" and the number 1 give
//   different sequences.
// - The 32-bit seed is expanded to the 4 state words with splitmix32, then
//   the generator is run 12 times to mix the state.
//
// Fork behaviour: fork(label) reads the parent's current state and does NOT
// advance it. The child's state is derived from the parent's state and the
// label. So:
// - forking never changes the parent's upcoming values;
// - forking the same label twice from the same parent state gives two
//   identical children (use distinct labels for distinct systems);
// - forking after the parent has drawn values gives a different child.

const UINT32 = 4294967296; // 2^32
const WARMUP_ROUNDS = 12;
const STATE_ALGO = "sfc32";

/**
 * FNV-1a 32-bit hash of a string's UTF-16 code units.
 * @param {string} str
 * @returns {number} unsigned 32-bit integer
 */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Returns a splitmix32 generator of unsigned 32-bit integers. */
function splitmix32(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    t ^= t >>> 15;
    return t >>> 0;
  };
}

function seedToUint32(seed) {
  if (typeof seed === "number") {
    if (!Number.isFinite(seed)) {
      throw new TypeError(`RNG seed must be a finite number, got ${seed}`);
    }
    if (!Number.isInteger(seed)) {
      throw new TypeError(`RNG seed number must be an integer, got ${seed}`);
    }
    return seed >>> 0;
  }
  if (typeof seed === "string") {
    return hashString("s:" + seed);
  }
  throw new TypeError(
    `RNG seed must be a number or string, got ${seed === null ? "null" : typeof seed}`,
  );
}

function isUint32(x) {
  return Number.isInteger(x) && x >= 0 && x < UINT32;
}

function assertFinite(name, value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number, got ${value}`);
  }
}

/** Builds an RNG object around four 32-bit state words. */
function fromState(a, b, c, d) {
  function nextUint32() {
    // Reference: tmp = a + b + counter++ (counter used before the increment)
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  }

  const rng = {
    /** Float in [0, 1). */
    next() {
      return nextUint32() / UINT32;
    },

    /** Integer in [min, max], both inclusive. */
    int(min, max) {
      if (!Number.isInteger(min) || !Number.isInteger(max)) {
        throw new TypeError(
          `int(min, max) needs integers, got ${min} and ${max}`,
        );
      }
      if (min > max) {
        throw new RangeError(`int(min, max): min ${min} is above max ${max}`);
      }
      const span = max - min + 1;
      if (span > UINT32) {
        throw new RangeError(`int(min, max): range is wider than 2^32`);
      }
      // Multiply-and-floor. The bias is at most span / 2^32, negligible for
      // the small ranges a sim uses.
      return min + Math.floor(rng.next() * span);
    },

    /** Float in [min, max). Returns min when min === max. */
    float(min, max) {
      assertFinite("float min", min);
      assertFinite("float max", max);
      if (min > max) {
        throw new RangeError(`float(min, max): min ${min} is above max ${max}`);
      }
      return min + rng.next() * (max - min);
    },

    /** True with probability p (0 = never, 1 = always). */
    chance(p) {
      assertFinite("chance p", p);
      if (p < 0 || p > 1) {
        throw new RangeError(`chance(p): p must be in [0, 1], got ${p}`);
      }
      return rng.next() < p;
    },

    /** A uniformly chosen element of a non-empty array. */
    pick(array) {
      if (!Array.isArray(array)) {
        throw new TypeError("pick(array) needs an array");
      }
      if (array.length === 0) {
        throw new RangeError("pick(array): array is empty");
      }
      return array[Math.floor(rng.next() * array.length)];
    },

    /** A shuffled copy of the array (Fisher–Yates). The input is untouched. */
    shuffle(array) {
      if (!Array.isArray(array)) {
        throw new TypeError("shuffle(array) needs an array");
      }
      const out = array.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },

    /**
     * Normally distributed float (Box–Muller). Uses two draws per call and
     * keeps no cached spare, so the whole state stays in getState().
     */
    normal(mean = 0, sd = 1) {
      assertFinite("normal mean", mean);
      assertFinite("normal sd", sd);
      if (sd < 0) {
        throw new RangeError(`normal(mean, sd): sd must be >= 0, got ${sd}`);
      }
      const u1 = 1 - rng.next(); // (0, 1], so log(u1) is finite
      const u2 = rng.next();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      return mean + sd * z;
    },

    /** Plain JSON-safe snapshot of the state. */
    getState() {
      return { algo: STATE_ALGO, s: [a >>> 0, b >>> 0, c >>> 0, d >>> 0] };
    },

    /** Restores a snapshot from getState(); the sequence resumes exactly. */
    setState(state) {
      if (
        !state ||
        typeof state !== "object" ||
        state.algo !== STATE_ALGO ||
        !Array.isArray(state.s) ||
        state.s.length !== 4 ||
        !state.s.every(isUint32)
      ) {
        throw new TypeError(
          'setState(state) needs { algo: "sfc32", s: [four unsigned 32-bit integers] }',
        );
      }
      [a, b, c, d] = state.s.map((x) => x | 0);
    },

    /**
     * A new, independent RNG derived from this one's current state and the
     * label. Does not advance this RNG (see the file header).
     */
    fork(label) {
      if (typeof label !== "string" || label.length === 0) {
        throw new TypeError("fork(label) needs a non-empty string label");
      }
      const mix = splitmix32(hashString("fork:" + label));
      const words = [a, b, c, d].map((w) => {
        const m = splitmix32((w ^ mix()) | 0);
        return m() | 0;
      });
      return warmedUp(fromState(...words));
    },
  };

  return rng;
}

function warmedUp(rng) {
  for (let i = 0; i < WARMUP_ROUNDS; i++) rng.next();
  return rng;
}

/**
 * Creates a seeded RNG.
 * @param {number|string} seed finite integer or any string
 */
export function createRng(seed) {
  const sm = splitmix32(seedToUint32(seed));
  return warmedUp(fromState(sm() | 0, sm() | 0, sm() | 0, sm() | 0));
}

/**
 * Creates an RNG from a getState() snapshot, e.g. when loading a save.
 * @param {{ algo: string, s: number[] }} state
 */
export function rngFromState(state) {
  const rng = fromState(0, 0, 0, 0);
  rng.setState(state);
  return rng;
}
