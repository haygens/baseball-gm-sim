import { describe, expect, it } from "vitest";
import { FIRST_NAMES, LAST_NAMES } from "../data/names.js";
import { createRng } from "./rng.js";
import { BLOCKED_NAME_HASHES, generateName, nameHash } from "./names.js";

describe("name lists", () => {
  it("have roughly 300 unique, non-empty names each", () => {
    for (const list of [FIRST_NAMES, LAST_NAMES]) {
      expect(list.length).toBeGreaterThanOrEqual(250);
      expect(new Set(list).size).toBe(list.length);
      for (const name of list) expect(name.trim()).toBe(name);
      for (const name of list) expect(name.length).toBeGreaterThan(0);
    }
  });
});

describe("generateName", () => {
  it("is deterministic for a seed", () => {
    const a = generateName(createRng(7));
    const b = generateName(createRng(7));
    expect(a).toEqual(b);
  });

  it("only uses names from the lists", () => {
    const rng = createRng("names");
    for (let i = 0; i < 2000; i++) {
      const { firstName, lastName } = generateName(rng);
      expect(FIRST_NAMES).toContain(firstName);
      expect(LAST_NAMES).toContain(lastName);
    }
  });

  it("re-rolls a blocklisted full name", () => {
    const first = generateName(createRng(42));
    const blockedHashes = [nameHash(first.firstName, first.lastName)];
    const second = generateName(createRng(42), { blockedHashes });
    expect(second).not.toEqual(first);
    expect(blockedHashes).not.toContain(
      nameHash(second.firstName, second.lastName),
    );
  });

  it("hashes are case-insensitive", () => {
    expect(nameHash("Ann", "Lee")).toBe(nameHash("ANN", "lee"));
  });

  it("ships a blocklist of 32-bit hashes, never names", () => {
    expect(BLOCKED_NAME_HASHES.length).toBeGreaterThan(10);
    for (const h of BLOCKED_NAME_HASHES) {
      expect(Number.isInteger(h) && h >= 0 && h < 2 ** 32).toBe(true);
    }
  });

  it("never returns a blocklisted name", () => {
    const blocked = new Set(BLOCKED_NAME_HASHES);
    const rng = createRng(1);
    for (let i = 0; i < 5000; i++) {
      const { firstName, lastName } = generateName(rng);
      expect(blocked.has(nameHash(firstName, lastName))).toBe(false);
    }
  });

  it("throws when every name is blocked", () => {
    const all = FIRST_NAMES.flatMap((f) =>
      LAST_NAMES.map((l) => nameHash(f, l)),
    );
    expect(() => generateName(createRng(1), { blockedHashes: all })).toThrow(
      /no allowed name/,
    );
  });
});
