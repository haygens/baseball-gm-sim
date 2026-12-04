// Name generation for fictional players.
//
// First and last names are drawn independently and uniformly from the
// generic lists in src/data/names.js. Random combinations can still match a
// real person by chance; that is acceptable for names this common.

import { FIRST_NAMES, LAST_NAMES } from "../data/names.js";
import { hashString } from "./rng.js";

/**
 * Blocklist of famous ballplayers' full names, stored ONLY as hashes so no
 * real player name appears in code or shipped data (CLAUDE.md Hard rule 3).
 * Each entry is hashString(`${firstName} ${lastName}`.toLowerCase()) from
 * rng.js (FNV-1a, 32-bit). A generated name whose hash is listed is re-rolled.
 * A 32-bit hash can collide with a harmless combination; that only costs one
 * extra re-roll.
 */
// prettier-ignore
export const BLOCKED_NAME_HASHES = Object.freeze([
  0x017acc59, 0xf6875dc5, 0x2a9f0f28, 0x53049cd6, 0x777638e9, 0x7e3affc1,
  0xf9a6b7a0, 0x364f633f, 0xe16db862, 0x3a934683, 0x6fecbce6, 0x8b569d9a,
  0xa38472ea, 0x80b443f5, 0x83435cf1, 0xdac77a36, 0x899012a5, 0x54ac74cf,
  0x8d9f3add, 0x16b81641, 0x00067f02, 0x1e8bf688, 0xaad7a71a, 0xf558804a,
  0xf605ae87, 0x60980506, 0x180845e7, 0x61c2d72f, 0xd08065a6, 0xe4e7d78e,
  0xfb1a9672, 0x46759ac2, 0xfea1347c, 0xf1e7dbe9, 0x2cb28e4a, 0x9c2da3fa,
  0xf7e3e147, 0x859902fc,
]);

const MAX_ATTEMPTS = 100;

/** Hash used by the blocklist for a full name. */
export function nameHash(firstName, lastName) {
  return hashString(`${firstName} ${lastName}`.toLowerCase());
}

/**
 * A random { firstName, lastName }. Re-rolls both parts on a blocklisted
 * full name.
 * @param {{ next(): number, pick<T>(a: T[]): T }} rng seeded RNG from rng.js
 * @param {{ blockedHashes?: readonly number[] }} [options] override the
 *   blocklist (used by tests)
 * @returns {{ firstName: string, lastName: string }}
 */
export function generateName(rng, options = {}) {
  const blocked = new Set(options.blockedHashes ?? BLOCKED_NAME_HASHES);
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const firstName = rng.pick(FIRST_NAMES);
    const lastName = rng.pick(LAST_NAMES);
    if (!blocked.has(nameHash(firstName, lastName))) {
      return { firstName, lastName };
    }
  }
  throw new Error(
    `generateName: no allowed name after ${MAX_ATTEMPTS} attempts`,
  );
}
