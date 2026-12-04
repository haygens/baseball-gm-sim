import { describe, expect, it } from "vitest";
import {
  HITTER_POSITIONS,
  HITTER_RATING_KEYS,
  OVERALL_WEIGHTS,
  PITCHER_POSITIONS,
  PITCHER_RATING_KEYS,
  RATING_MAX,
  RATING_MIN,
  createPlayer,
  overall,
  validatePlayer,
} from "./player.js";

function hitter(overrides = {}) {
  return {
    id: "p-1",
    firstName: "Test",
    lastName: "Hitter",
    age: 24,
    bats: "L",
    throws: "R",
    type: "hitter",
    position: "SS",
    true: {
      contact: 55,
      power: 45,
      eye: 50,
      avoidK: 60,
      speed: 65,
      fielding: 60,
      arm: 55,
    },
    potential: {
      contact: 60,
      power: 55,
      eye: 55,
      avoidK: 60,
      speed: 65,
      fielding: 70,
      arm: 60,
    },
    ...overrides,
  };
}

function pitcher(overrides = {}) {
  return {
    id: "p-2",
    firstName: "Test",
    lastName: "Pitcher",
    age: 28,
    bats: "R",
    throws: "L",
    type: "pitcher",
    position: "SP",
    true: { stuff: 60, control: 50, movement: 55, stamina: 65 },
    potential: { stuff: 65, control: 55, movement: 55, stamina: 65 },
    ...overrides,
  };
}

function withRating(base, group, key, value) {
  return { ...base, [group]: { ...base[group], [key]: value } };
}

function expectProblem(player, pattern) {
  const problems = validatePlayer(player);
  expect(problems.some((p) => pattern.test(p))).toBe(true);
  expect(() => createPlayer(player)).toThrow(/Invalid player/);
}

describe("valid players", () => {
  it("a valid hitter and a valid pitcher pass", () => {
    expect(validatePlayer(hitter())).toEqual([]);
    expect(validatePlayer(pitcher())).toEqual([]);
  });

  it("createPlayer returns an unfrozen copy equal to the input", () => {
    const input = hitter();
    const p = createPlayer(input);
    expect(p).toEqual(input);
    expect(p).not.toBe(input);
    expect(p.true).not.toBe(input.true);
    expect(Object.isFrozen(p)).toBe(false);
  });

  it("accepts every position for its type and the rating limits", () => {
    for (const position of HITTER_POSITIONS) {
      expect(validatePlayer(hitter({ position }))).toEqual([]);
    }
    for (const position of PITCHER_POSITIONS) {
      expect(validatePlayer(pitcher({ position }))).toEqual([]);
    }
    const edge = hitter();
    for (const k of HITTER_RATING_KEYS) {
      edge.true[k] = RATING_MIN;
      edge.potential[k] = RATING_MAX;
    }
    expect(validatePlayer(edge)).toEqual([]);
  });

  it("survives JSON.stringify / parse unchanged", () => {
    for (const p of [createPlayer(hitter()), createPlayer(pitcher())]) {
      const back = JSON.parse(JSON.stringify(p));
      expect(back).toEqual(p);
      expect(validatePlayer(back)).toEqual([]);
    }
  });
});

describe("invalid players", () => {
  it("rating out of range", () => {
    expectProblem(
      withRating(hitter(), "true", "power", 19),
      /true\.power must be 20–80/,
    );
    expectProblem(
      withRating(pitcher(), "potential", "stuff", 81),
      /potential\.stuff must be 20–80/,
    );
  });

  it("non-integer rating", () => {
    expectProblem(
      withRating(hitter(), "true", "eye", 50.5),
      /true\.eye must be an integer/,
    );
    expectProblem(
      withRating(pitcher(), "true", "control", "50"),
      /true\.control must be an integer/,
    );
    expectProblem(
      withRating(pitcher(), "true", "control", NaN),
      /true\.control must be an integer/,
    );
  });

  it("potential below true", () => {
    expectProblem(
      withRating(hitter(), "potential", "speed", 64),
      /potential\.speed \(64\) must not be below true\.speed \(65\)/,
    );
  });

  it("wrong position for type", () => {
    expectProblem(hitter({ position: "SP" }), /position for a hitter/);
    expectProblem(pitcher({ position: "CF" }), /position for a pitcher/);
    expectProblem(hitter({ position: "P" }), /position/);
  });

  it("missing rating key", () => {
    const h = hitter();
    delete h.true.arm;
    expectProblem(h, /true\.arm is missing/);
    const p = pitcher();
    delete p.potential.stamina;
    expectProblem(p, /potential\.stamina is missing/);
  });

  it("rating key from the other type", () => {
    expectProblem(
      withRating(pitcher(), "true", "contact", 50),
      /true\.contact is not a rating/,
    );
  });

  it("ratings not an object", () => {
    expectProblem(hitter({ true: null }), /true must be an object/);
    expectProblem(
      pitcher({ potential: [60, 50, 55, 65] }),
      /potential must be an object/,
    );
  });

  it("bad bats / throws", () => {
    expectProblem(hitter({ bats: "B" }), /bats must be one of L, R, S/);
    expectProblem(hitter({ throws: "S" }), /throws must be one of L, R/);
    expectProblem(pitcher({ throws: undefined }), /throws/);
  });

  it("bad type, id, names, age, unknown field", () => {
    expectProblem(hitter({ type: "fielder" }), /type must be one of/);
    expectProblem(hitter({ id: "" }), /id must be a non-empty string/);
    expectProblem(hitter({ id: 7 }), /id must be a non-empty string/);
    expectProblem(hitter({ lastName: "  " }), /lastName/);
    expectProblem(hitter({ age: 24.5 }), /age must be an integer/);
    expectProblem(hitter({ age: 12 }), /age must be 16–50/);
    expectProblem(hitter({ ovr: 60 }), /unknown field "ovr"/);
  });

  it("non-objects", () => {
    expect(validatePlayer(null)).toEqual(["player must be an object"]);
    expect(validatePlayer([])).toEqual(["player must be an object"]);
    expect(() => createPlayer(undefined)).toThrow(/Invalid player/);
  });

  it("reports every problem, not just the first", () => {
    const bad = withRating(
      hitter({ bats: "X", position: "RP" }),
      "true",
      "arm",
      90,
    );
    expect(validatePlayer(bad).length).toBeGreaterThanOrEqual(3);
  });
});

describe("overall (hidden data)", () => {
  it("weights sum to 1 for each type", () => {
    for (const w of Object.values(OVERALL_WEIGHTS)) {
      const sum = Object.values(w).reduce((s, x) => s + x, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
    expect(Object.keys(OVERALL_WEIGHTS.hitter).sort()).toEqual(
      [...HITTER_RATING_KEYS].sort(),
    );
    expect(Object.keys(OVERALL_WEIGHTS.pitcher).sort()).toEqual(
      [...PITCHER_RATING_KEYS].sort(),
    );
  });

  it("is an integer in 20–80, including at the extremes", () => {
    for (const p of [hitter(), pitcher()]) {
      const o = overall(p);
      expect(Number.isInteger(o)).toBe(true);
      expect(o >= RATING_MIN && o <= RATING_MAX).toBe(true);
    }
    for (const value of [RATING_MIN, RATING_MAX]) {
      const h = hitter();
      for (const k of HITTER_RATING_KEYS) h.true[k] = h.potential[k] = value;
      expect(overall(h)).toBe(value);
      const p = pitcher();
      for (const k of PITCHER_RATING_KEYS) p.true[k] = p.potential[k] = value;
      expect(overall(p)).toBe(value);
    }
  });

  it("uses true ratings, not potential", () => {
    const a = hitter();
    const b = withRating(hitter(), "potential", "power", 80);
    expect(overall(a)).toBe(overall(b));
  });

  it("matches the documented weighted average", () => {
    // 0.35*60 + 0.25*50 + 0.25*55 + 0.15*65 = 57
    expect(overall(pitcher())).toBe(57);
  });
});
