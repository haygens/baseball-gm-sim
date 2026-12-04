import { describe, expect, it } from "vitest";
import { createRng, hashString, rngFromState } from "./rng.js";

function draws(rng, n) {
  return Array.from({ length: n }, () => rng.next());
}

describe("createRng: determinism", () => {
  it("same seed gives the same first 1,000 values", () => {
    expect(draws(createRng(42), 1000)).toEqual(draws(createRng(42), 1000));
    expect(draws(createRng("league-1"), 1000)).toEqual(
      draws(createRng("league-1"), 1000),
    );
  });

  it("different seeds give different sequences", () => {
    expect(draws(createRng(1), 20)).not.toEqual(draws(createRng(2), 20));
    expect(draws(createRng("a"), 20)).not.toEqual(draws(createRng("b"), 20));
  });

  it("accepts number and string seeds, and they don't collide", () => {
    expect(draws(createRng(7), 5)).not.toEqual(draws(createRng("7"), 5));
    expect(() => createRng(0)).not.toThrow();
    expect(() => createRng(-5)).not.toThrow();
    expect(() => createRng("")).not.toThrow();
  });

  it("matches pinned values, so the algorithm never changes by accident", () => {
    // If this fails, every existing save and seed would replay differently.
    const rng = createRng(12345);
    const firstInts = Array.from({ length: 5 }, () => rng.int(0, 999999));
    expect(firstInts).toEqual(PINNED_12345);
  });

  it("next() stays in [0, 1)", () => {
    const rng = createRng("range");
    for (let i = 0; i < 10000; i++) {
      const x = rng.next();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });

  it("hashString is FNV-1a 32-bit", () => {
    expect(hashString("")).toBe(0x811c9dc5);
    expect(hashString("a")).toBe(0xe40c292c);
    expect(hashString("foobar")).toBe(0xbf9cf968);
  });
});

describe("getState / setState", () => {
  it("resumes the exact sequence", () => {
    const rng = createRng("save-test");
    draws(rng, 137);
    const state = rng.getState();
    const expected = draws(rng, 500);

    rng.setState(state);
    expect(draws(rng, 500)).toEqual(expected);

    const restored = rngFromState(JSON.parse(JSON.stringify(state)));
    expect(draws(restored, 500)).toEqual(expected);
  });

  it("state is plain JSON-safe data", () => {
    const state = createRng(9).getState();
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    expect(state.algo).toBe("sfc32");
    expect(state.s).toHaveLength(4);
  });

  it("getState returns a snapshot, not a live view", () => {
    const rng = createRng(3);
    const state = rng.getState();
    const copy = structuredClone(state);
    rng.next();
    expect(state).toEqual(copy);
  });

  it("rejects malformed state", () => {
    const rng = createRng(1);
    expect(() => rng.setState(null)).toThrow(/setState/);
    expect(() => rng.setState({ algo: "other", s: [1, 2, 3, 4] })).toThrow();
    expect(() => rng.setState({ algo: "sfc32", s: [1, 2, 3] })).toThrow();
    expect(() => rng.setState({ algo: "sfc32", s: [1, 2, 3, -1] })).toThrow();
    expect(() =>
      rng.setState({ algo: "sfc32", s: [1, 2, 3, 2 ** 32] }),
    ).toThrow();
    expect(() => rng.setState({ algo: "sfc32", s: [1, 2, 3, 1.5] })).toThrow();
  });
});

describe("fork", () => {
  it("is reproducible: same parent state + same label = same child", () => {
    const a = createRng(100).fork("schedule");
    const b = createRng(100).fork("schedule");
    expect(draws(a, 200)).toEqual(draws(b, 200));
  });

  it("does not advance the parent", () => {
    const parent = createRng(100);
    const untouched = createRng(100);
    parent.fork("games");
    parent.fork("development");
    expect(draws(parent, 200)).toEqual(draws(untouched, 200));
  });

  it("drawing from a child does not affect the parent", () => {
    const parent = createRng(100);
    const untouched = createRng(100);
    const child = parent.fork("games");
    draws(child, 1000);
    expect(draws(parent, 50)).toEqual(draws(untouched, 50));
  });

  it("different labels give different children, and differ from the parent", () => {
    const parent = createRng(100);
    const games = draws(parent.fork("games"), 20);
    const dev = draws(parent.fork("development"), 20);
    expect(games).not.toEqual(dev);
    expect(games).not.toEqual(draws(createRng(100), 20));
  });

  it("forking after the parent advances gives a different child", () => {
    const parent = createRng(100);
    const first = draws(parent.fork("games"), 20);
    parent.next();
    expect(draws(parent.fork("games"), 20)).not.toEqual(first);
  });

  it("needs a non-empty string label", () => {
    const rng = createRng(1);
    expect(() => rng.fork("")).toThrow(/label/);
    expect(() => rng.fork(5)).toThrow(/label/);
    expect(() => rng.fork()).toThrow(/label/);
  });
});

describe("helpers", () => {
  it("int stays in range and hits both ends", () => {
    const rng = createRng("int");
    let sawMin = false;
    let sawMax = false;
    for (let i = 0; i < 5000; i++) {
      const x = rng.int(20, 80);
      expect(Number.isInteger(x)).toBe(true);
      expect(x >= 20 && x <= 80).toBe(true);
      if (x === 20) sawMin = true;
      if (x === 80) sawMax = true;
    }
    expect(sawMin && sawMax).toBe(true);
    expect(rng.int(5, 5)).toBe(5);
    expect(rng.int(-3, -1)).toBeLessThan(0);
  });

  it("float stays in [min, max)", () => {
    const rng = createRng("float");
    for (let i = 0; i < 2000; i++) {
      const x = rng.float(-2.5, 4);
      expect(x >= -2.5 && x < 4).toBe(true);
    }
    expect(rng.float(3, 3)).toBe(3);
  });

  it("chance respects 0, 1 and roughly p", () => {
    const rng = createRng("chance");
    let hits = 0;
    for (let i = 0; i < 10000; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
      if (rng.chance(0.3)) hits++;
    }
    expect(hits / 10000).toBeGreaterThan(0.28);
    expect(hits / 10000).toBeLessThan(0.32);
  });

  it("pick returns elements of the array and reaches all of them", () => {
    const rng = createRng("pick");
    const items = ["a", "b", "c", "d"];
    const seen = new Set();
    for (let i = 0; i < 200; i++) seen.add(rng.pick(items));
    expect([...seen].sort()).toEqual(items);
  });

  it("shuffle returns a new permutation and leaves the input alone", () => {
    const rng = createRng("shuffle");
    const input = Array.from({ length: 20 }, (_, i) => i);
    const before = input.slice();
    const out = rng.shuffle(input);
    expect(out).not.toBe(input);
    expect(input).toEqual(before);
    expect(out.slice().sort((x, y) => x - y)).toEqual(before);
    expect(out).not.toEqual(before);
    expect(rng.shuffle([])).toEqual([]);
  });

  it("normal has about the right mean and sd over 10,000 draws", () => {
    const rng = createRng("normal");
    const n = 10000;
    const xs = Array.from({ length: n }, () => rng.normal(50, 10));
    const mean = xs.reduce((s, x) => s + x, 0) / n;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / n);
    expect(Math.abs(mean - 50)).toBeLessThan(0.5);
    expect(Math.abs(sd - 10)).toBeLessThan(0.5);
    expect(xs.every(Number.isFinite)).toBe(true);
    expect(rng.normal(7, 0)).toBe(7);
  });
});

describe("errors", () => {
  it("rejects bad seeds", () => {
    expect(() => createRng(NaN)).toThrow(/finite/);
    expect(() => createRng(Infinity)).toThrow(/finite/);
    expect(() => createRng(1.5)).toThrow(/integer/);
    expect(() => createRng(undefined)).toThrow(/number or string/);
    expect(() => createRng(null)).toThrow(/number or string/);
    expect(() => createRng({})).toThrow(/number or string/);
  });

  it("rejects bad helper arguments", () => {
    const rng = createRng(1);
    expect(() => rng.int(5, 1)).toThrow(/min 5 is above max 1/);
    expect(() => rng.int(1.5, 3)).toThrow(/integers/);
    expect(() => rng.int(0, 2 ** 33)).toThrow(/2\^32/);
    expect(() => rng.float(2, 1)).toThrow(/above/);
    expect(() => rng.float(NaN, 1)).toThrow(/finite/);
    expect(() => rng.chance(1.2)).toThrow(/\[0, 1\]/);
    expect(() => rng.chance(NaN)).toThrow(/finite/);
    expect(() => rng.pick([])).toThrow(/empty/);
    expect(() => rng.pick("abc")).toThrow(/array/);
    expect(() => rng.shuffle(null)).toThrow(/array/);
    expect(() => rng.normal(0, -1)).toThrow(/sd/);
  });
});

const PINNED_12345 = [498803, 718024, 465108, 727176, 261559];
