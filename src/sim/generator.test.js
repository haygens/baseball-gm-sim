import { describe, expect, it } from "vitest";
import { FIRST_NAMES, LAST_NAMES } from "../data/names.js";
import {
  AGE_MAX,
  AGE_MIN,
  HITTER_POSITIONS,
  HITTER_RATING_KEYS,
  PITCHER_POSITIONS,
  PITCHER_RATING_KEYS,
  overall,
  validatePlayer,
} from "./player.js";
import { createRng } from "./rng.js";
import { LEVEL_PROFILES, LEVELS, generatePlayer } from "./generator.js";

function many(seed, n, options) {
  const rng = createRng(seed);
  const out = [];
  for (let i = 0; i < n; i++) out.push(generatePlayer(rng, options));
  return out;
}

function mean(values) {
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function sd(values) {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

function corr(xs, ys) {
  const mx = mean(xs);
  const my = mean(ys);
  let cov = 0;
  for (let i = 0; i < xs.length; i++) cov += (xs[i] - mx) * (ys[i] - my);
  return cov / xs.length / (sd(xs) * sd(ys));
}

const share = (list, pred) => list.filter(pred).length / list.length;
const ratingsOf = (players, key) => players.map((p) => p.true[key]);
const atPosition = (players, pos) => players.filter((p) => p.position === pos);

// Shared samples, generated once for the distribution tests.
const N = 5000;
const mlbHitters = many("dist-hitters", N, { type: "hitter" });
const mlbPitchers = many("dist-pitchers", N, { type: "pitcher" });

describe("generatePlayer: options and determinism", () => {
  it("gives identical players for the same seed and options", () => {
    for (const options of [
      { type: "hitter" },
      { type: "pitcher", level: "a" },
      { type: "hitter", position: "SS", age: 22, level: "amateur" },
    ]) {
      expect(many(99, 20, options)).toEqual(many(99, 20, options));
    }
  });

  it("gives different players for different seeds", () => {
    const a = many(1, 20, { type: "hitter" });
    const b = many(2, 20, { type: "hitter" });
    expect(a.map((p) => p.id)).not.toEqual(b.map((p) => p.id));
    expect(a.map((p) => p.true)).not.toEqual(b.map((p) => p.true));
  });

  it("advances the rng so consecutive players differ", () => {
    const [a, b] = many(5, 2, { type: "pitcher" });
    expect(a.id).not.toBe(b.id);
  });

  it("advances the rng by exactly one draw per player", () => {
    const rng = createRng(11);
    const twin = createRng(11);
    generatePlayer(rng, { type: "hitter", position: "C", age: 30 });
    twin.next();
    expect(rng.getState()).toEqual(twin.getState());
  });

  it("keeps ratings independent of the name stream and of forced age", () => {
    // Forcing the age changes only the age (and so potential), not true ratings.
    const free = generatePlayer(createRng(3), {
      type: "hitter",
      position: "CF",
    });
    const forced = generatePlayer(createRng(3), {
      type: "hitter",
      position: "CF",
      age: 33,
    });
    expect(forced.true).toEqual(free.true);
    expect(forced.firstName).toBe(free.firstName);
    expect(forced.lastName).toBe(free.lastName);
  });

  it("uses the given position, age, level and id", () => {
    const p = generatePlayer(createRng(1), {
      type: "pitcher",
      position: "RP",
      age: 34,
      level: "aaa",
      id: "custom-1",
    });
    expect(p).toMatchObject({
      type: "pitcher",
      position: "RP",
      age: 34,
      id: "custom-1",
    });
  });

  it("derives stable ids from the rng", () => {
    const ids = many("ids", 2000, { type: "hitter" }).map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^p_[0-9a-f]{16}$/);
  });

  it("rejects bad options", () => {
    const rng = createRng(1);
    expect(() => generatePlayer(rng, {})).toThrow(/type/);
    expect(() => generatePlayer(rng)).toThrow(/type/);
    expect(() => generatePlayer(rng, { type: "coach" })).toThrow(/type/);
    expect(() =>
      generatePlayer(rng, { type: "hitter", position: "SP" }),
    ).toThrow(/position/);
    expect(() => generatePlayer(rng, { type: "hitter", level: "aa" })).toThrow(
      /level/,
    );
    expect(() => generatePlayer(rng, { type: "hitter", age: 15 })).toThrow(
      /age/,
    );
    expect(() => generatePlayer(rng, { type: "hitter", age: 25.5 })).toThrow(
      /age/,
    );
    expect(() => generatePlayer(rng, { type: "hitter", id: " " })).toThrow(
      /id/,
    );
    expect(() => generatePlayer(null, { type: "hitter" })).toThrow(/RNG/);
  });
});

describe("generatePlayer: validity", () => {
  it("every player passes validatePlayer across types, positions and levels", () => {
    const rng = createRng("valid");
    let checked = 0;
    for (const level of LEVELS) {
      for (const [type, positions] of [
        ["hitter", HITTER_POSITIONS],
        ["pitcher", PITCHER_POSITIONS],
      ]) {
        for (const position of [...positions, undefined]) {
          for (let i = 0; i < 60; i++) {
            const p = generatePlayer(rng, { type, position, level });
            expect(validatePlayer(p)).toEqual([]);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(2500);
  });

  it("names come only from the lists", () => {
    for (const p of mlbHitters.slice(0, 1000)) {
      expect(FIRST_NAMES).toContain(p.firstName);
      expect(LAST_NAMES).toContain(p.lastName);
    }
  });
});

describe("generatePlayer: MLB-level distributions", () => {
  const cases = [
    ...HITTER_RATING_KEYS.map((k) => [k, mlbHitters]),
    ...PITCHER_RATING_KEYS.filter((k) => k !== "stamina").map((k) => [
      k,
      mlbPitchers,
    ]),
  ];

  it.each(cases)(
    "%s: mean near 50, sensible spread, no clamp piles",
    (key, players) => {
      const values = ratingsOf(players, key);
      expect(Math.abs(mean(values) - 50)).toBeLessThanOrEqual(3);
      expect(sd(values)).toBeGreaterThan(6);
      expect(sd(values)).toBeLessThan(12);
      expect(share(values, (v) => v >= 70)).toBeLessThan(0.05);
      expect(share(values, (v) => v === 80)).toBeLessThan(0.005);
      expect(share(values, (v) => v === 20)).toBeLessThan(0.005);
      expect(share(values, (v) => v >= 40 && v <= 60)).toBeGreaterThan(0.65);
    },
  );

  it("stamina: SP at least 50, RP 20–40, no piles at the bounds", () => {
    const sp = ratingsOf(atPosition(mlbPitchers, "SP"), "stamina");
    const rp = ratingsOf(atPosition(mlbPitchers, "RP"), "stamina");
    expect(Math.min(...sp)).toBeGreaterThanOrEqual(50);
    expect(Math.abs(mean(sp) - 62)).toBeLessThanOrEqual(3);
    expect(Math.min(...rp)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...rp)).toBeLessThanOrEqual(40);
    expect(share(sp, (v) => v === 50)).toBeLessThan(0.05);
    expect(share(rp, (v) => v === 20)).toBeLessThan(0.02);
    expect(share(rp, (v) => v === 40)).toBeLessThan(0.05);
  });

  it("good players tend to be good across the board", () => {
    expect(
      corr(ratingsOf(mlbHitters, "contact"), ratingsOf(mlbHitters, "eye")),
    ).toBeGreaterThan(0.2);
    expect(
      corr(ratingsOf(mlbPitchers, "stuff"), ratingsOf(mlbPitchers, "control")),
    ).toBeGreaterThan(0.2);
  });

  it("power trades off mildly against contact and avoidK", () => {
    const power = ratingsOf(mlbHitters, "power");
    expect(corr(power, ratingsOf(mlbHitters, "contact"))).toBeLessThan(0.05);
    expect(corr(power, ratingsOf(mlbHitters, "avoidK"))).toBeLessThan(0);
    expect(corr(power, ratingsOf(mlbHitters, "avoidK"))).toBeGreaterThan(-0.4);
  });

  it("MLB ages are mostly 23–36 around 28", () => {
    const ages = mlbHitters.map((p) => p.age);
    expect(Math.abs(mean(ages) - 28.5)).toBeLessThan(1);
    expect(share(ages, (a) => a >= 23 && a <= 36)).toBeGreaterThan(0.9);
  });
});

describe("generatePlayer: levels", () => {
  it("average overall goes mlb > aaa > a > amateur", () => {
    for (const type of ["hitter", "pitcher"]) {
      const avg = LEVELS.map((level) =>
        mean(many(`lvl-${type}-${level}`, 1000, { type, level }).map(overall)),
      );
      for (let i = 1; i < avg.length; i++)
        expect(avg[i - 1]).toBeGreaterThan(avg[i] + 2);
    }
  });

  it("ages stay within each level's range and the model's bounds", () => {
    const ranges = {
      mlb: [21, 40],
      aaa: [20, 33],
      a: [18, 26],
      amateur: [18, 22],
    };
    for (const level of LEVELS) {
      const ages = many(`age-${level}`, 1000, { type: "hitter", level }).map(
        (p) => p.age,
      );
      const [lo, hi] = ranges[level];
      expect(Math.min(...ages)).toBeGreaterThanOrEqual(Math.max(lo, AGE_MIN));
      expect(Math.max(...ages)).toBeLessThanOrEqual(Math.min(hi, AGE_MAX));
    }
    const a = many("age-a-mostly", 1000, { type: "hitter", level: "a" }).map(
      (p) => p.age,
    );
    expect(share(a, (x) => x >= 19 && x <= 24)).toBeGreaterThan(0.85);
    const aaa = many("age-aaa-mostly", 1000, {
      type: "hitter",
      level: "aaa",
    }).map((p) => p.age);
    expect(share(aaa, (x) => x >= 22 && x <= 28)).toBeGreaterThan(0.85);
  });

  it("documents a profile for every level", () => {
    expect(Object.keys(LEVEL_PROFILES)).toEqual([...LEVELS]);
  });
});

describe("generatePlayer: position profiles", () => {
  const avgAt = (players, pos, key) =>
    mean(ratingsOf(atPosition(players, pos), key));

  it("hitters", () => {
    expect(avgAt(mlbHitters, "SS", "fielding")).toBeGreaterThan(
      avgAt(mlbHitters, "1B", "fielding") + 5,
    );
    expect(avgAt(mlbHitters, "C", "arm")).toBeGreaterThan(
      avgAt(mlbHitters, "1B", "arm") + 4,
    );
    expect(avgAt(mlbHitters, "CF", "speed")).toBeGreaterThan(
      avgAt(mlbHitters, "C", "speed") + 5,
    );
    expect(avgAt(mlbHitters, "1B", "power")).toBeGreaterThan(
      avgAt(mlbHitters, "SS", "power") + 4,
    );
    expect(avgAt(mlbHitters, "DH", "power")).toBeGreaterThan(
      avgAt(mlbHitters, "SS", "power") + 4,
    );
    expect(avgAt(mlbHitters, "DH", "fielding")).toBeLessThan(
      avgAt(mlbHitters, "SS", "fielding") - 8,
    );
    expect(avgAt(mlbHitters, "RF", "arm")).toBeGreaterThan(
      avgAt(mlbHitters, "LF", "arm"),
    );
  });

  it("pitchers: SP stamina well above RP", () => {
    expect(avgAt(mlbPitchers, "SP", "stamina")).toBeGreaterThan(
      avgAt(mlbPitchers, "RP", "stamina") + 20,
    );
  });

  it("picks positions with realistic frequency", () => {
    const counts = {};
    for (const p of mlbHitters)
      counts[p.position] = (counts[p.position] ?? 0) + 1;
    for (const pos of HITTER_POSITIONS) {
      expect(counts[pos] / N).toBeGreaterThan(0.05);
      expect(counts[pos] / N).toBeLessThan(0.2);
    }
    const sp = share(mlbPitchers, (p) => p.position === "SP");
    expect(sp).toBeGreaterThan(0.35);
    expect(sp).toBeLessThan(0.55);
  });
});

describe("generatePlayer: handedness", () => {
  it("lefty pitchers are about a quarter to a third", () => {
    const l = share(mlbPitchers, (p) => p.throws === "L");
    expect(l).toBeGreaterThan(0.22);
    expect(l).toBeLessThan(0.34);
  });

  it("hitters bat R most, L about a third, S rarely", () => {
    const r = share(mlbHitters, (p) => p.bats === "R");
    const l = share(mlbHitters, (p) => p.bats === "L");
    const s = share(mlbHitters, (p) => p.bats === "S");
    expect(r).toBeGreaterThan(l);
    expect(l).toBeGreaterThan(0.27);
    expect(l).toBeLessThan(0.4);
    expect(s).toBeGreaterThan(0.01);
    expect(s).toBeLessThan(0.1);
  });

  it("L-throwing C, 2B, 3B and SS are at or near zero", () => {
    const infield = mlbHitters.filter((p) =>
      ["C", "2B", "3B", "SS"].includes(p.position),
    );
    expect(share(infield, (p) => p.throws === "L")).toBeLessThan(0.01);
    // Even when the position is forced.
    const forcedSS = many("ss-lefty", 1000, { type: "hitter", position: "SS" });
    expect(share(forcedSS, (p) => p.throws === "L")).toBeLessThan(0.01);
  });
});

describe("generatePlayer: potential", () => {
  it("is never below true and never above 80", () => {
    for (const p of [...mlbHitters, ...mlbPitchers]) {
      for (const [k, v] of Object.entries(p.true)) {
        expect(p.potential[k]).toBeGreaterThanOrEqual(v);
        expect(p.potential[k]).toBeLessThanOrEqual(80);
      }
    }
  });

  const avgGap = (players) =>
    mean(
      players.map((p) => {
        const keys = Object.keys(p.true);
        return mean(keys.map((k) => p.potential[k] - p.true[k]));
      }),
    );

  it("young players have a much wider gap than 30-year-olds", () => {
    const young = many("pot-20", 500, { type: "hitter", age: 20, level: "a" });
    const old = many("pot-30", 500, { type: "hitter", age: 30 });
    expect(avgGap(young)).toBeGreaterThan(8);
    expect(avgGap(old)).toBeLessThan(0.5);
    expect(avgGap(young)).toBeGreaterThan(avgGap(old) + 8);
  });

  it("players 28 and older have potential equal or nearly equal to true", () => {
    const vets = many("pot-vets", 500, { type: "pitcher", age: 28 });
    expect(avgGap(vets)).toBeLessThanOrEqual(1);
  });
});
