import { describe, expect, it } from "vitest";
import { LEAGUE_BASELINE } from "../data/leagueBaseline.js";
import { createRng } from "./rng.js";
import {
  BATTED_BALL_TYPES,
  OUTCOMES,
  PA_RESULTS,
  PA_TENDENCIES,
  plateAppearanceProbabilities,
  resolvePlateAppearance,
} from "./plateAppearance.js";

// --- helpers ---------------------------------------------------------------

function hitter(r = 50, overrides = {}, bats = "R") {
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
      ...overrides,
    },
  };
}

function pitcher(r = 50, overrides = {}, throws = "R") {
  return {
    type: "pitcher",
    throws,
    true: { stuff: r, control: r, movement: r, stamina: r, ...overrides },
  };
}

/** Slash line and rates from a table of per-PA result probabilities or counts. */
function line(results) {
  const total = Object.values(results).reduce((s, v) => s + v, 0);
  const r = (k) => (results[k] ?? 0) / total;
  const ab = 1 - r("BB") - r("HBP");
  const h = r("1B") + r("2B") + r("3B") + r("HR");
  const tb = r("1B") + 2 * r("2B") + 3 * r("3B") + 4 * r("HR");
  const avg = h / ab;
  const obp = h + r("BB") + r("HBP");
  const slg = tb / ab;
  return {
    avg,
    obp,
    slg,
    ops: obp + slg,
    K: r("K"),
    BB: r("BB"),
    HBP: r("HBP"),
    HR: r("HR"),
    "1B": r("1B"),
    "2B": r("2B"),
    "3B": r("3B"),
    OUT: r("OUT"),
  };
}

/**
 * Exact probabilities with the platoon effect averaged out: an R batter
 * against an R pitcher and an L pitcher with the same ratings.
 */
function neutral(batter, pitcherRatings) {
  const b = { ...batter, bats: "R" };
  const same = plateAppearanceProbabilities(b, {
    ...pitcherRatings,
    throws: "R",
  });
  const opp = plateAppearanceProbabilities(b, {
    ...pitcherRatings,
    throws: "L",
  });
  const out = {};
  for (const k of PA_RESULTS) out[k] = (same.results[k] + opp.results[k]) / 2;
  return out;
}

/** Samples n PAs, alternating R and L pitchers. Returns counts. */
function sample(seed, n, batter, pitcherRatings) {
  const rng = createRng(seed);
  const pitchers = [
    { ...pitcherRatings, throws: "R" },
    { ...pitcherRatings, throws: "L" },
  ];
  const results = {};
  const outTypes = { GB: 0, FB: 0, LD: 0, PU: 0 };
  for (let i = 0; i < n; i++) {
    const pa = resolvePlateAppearance(rng, batter, pitchers[i & 1]);
    results[pa.result] = (results[pa.result] ?? 0) + 1;
    if (pa.result === "OUT") outTypes[pa.battedBall]++;
  }
  return { results, outTypes };
}

// --- tests -----------------------------------------------------------------

describe("resolvePlateAppearance: determinism", () => {
  const run = (seed, n = 500) => {
    const rng = createRng(seed);
    const b = hitter(55, { power: 65 }, "L");
    const p = pitcher(48, { stuff: 60 });
    return Array.from({ length: n }, () => resolvePlateAppearance(rng, b, p));
  };

  it("gives the same sequence for the same seed", () => {
    expect(run("det")).toEqual(run("det"));
  });

  it("gives a different sequence for a different seed", () => {
    expect(run("det")).not.toEqual(run("det-2"));
  });

  it("uses exactly one rng draw per plate appearance", () => {
    const a = createRng(99);
    const b = createRng(99);
    for (let i = 0; i < 100; i++)
      resolvePlateAppearance(a, hitter(), pitcher());
    for (let i = 0; i < 100; i++) b.next();
    expect(a.getState()).toEqual(b.getState());
  });

  it("returns a plain { result, battedBall } object", () => {
    const pa = resolvePlateAppearance(createRng(1), hitter(), pitcher());
    expect(Object.keys(pa).sort()).toEqual(["battedBall", "result"]);
  });
});

describe("calibration: all-50 vs all-50", () => {
  const { rates, targets, outBattedBall } = LEAGUE_BASELINE;

  it("averaged over handedness, the exact probabilities equal the baseline", () => {
    const t = neutral(hitter(), pitcher());
    for (const k of PA_RESULTS) expect(t[k]).toBeCloseTo(rates[k], 3);
    const l = line(t);
    expect(l.avg).toBeCloseTo(targets.AVG, 3);
    expect(l.obp).toBeCloseTo(targets.OBP, 3);
    expect(l.slg).toBeCloseTo(targets.SLG, 3);
  });

  // 200,000 PAs: standard errors are ~.001 for AVG/OBP/K%, ~.0004 for HR%.
  // Tolerances are about 4 standard errors.
  const N = 200_000;
  const { results, outTypes } = sample("calibration", N, hitter(), pitcher());
  const l = line(results);

  it("sampled per-PA rates land within tolerance of the baseline", () => {
    const tol = { K: 0.004, BB: 0.003, HBP: 0.001, HR: 0.0016, "1B": 0.0035 };
    tol["2B"] = 0.002;
    tol["3B"] = 0.0006;
    tol.OUT = 0.005;
    for (const [k, t] of Object.entries(tol)) {
      expect(Math.abs(l[k] - rates[k]), k).toBeLessThan(t);
    }
  });

  it("sampled slash line lands within tolerance of the targets", () => {
    expect(Math.abs(l.avg - targets.AVG)).toBeLessThan(0.005);
    expect(Math.abs(l.obp - targets.OBP)).toBeLessThan(0.005);
    expect(Math.abs(l.slg - targets.SLG)).toBeLessThan(0.008);
  });

  it("sampled out types match the baseline split", () => {
    const outs = results.OUT;
    for (const t of BATTED_BALL_TYPES) {
      expect(Math.abs(outTypes[t] / outs - outBattedBall[t]), t).toBeLessThan(
        0.008,
      );
    }
  });
});

describe("direction: one rating up, the rest at 50", () => {
  const base = line(neutral(hitter(), pitcher()));
  const withBatter = (key, v) =>
    line(neutral(hitter(50, { [key]: v }), pitcher()));
  const withPitcher = (key, v) =>
    line(neutral(hitter(), pitcher(50, { [key]: v })));

  const cases = [
    ["batter", "avoidK", "K", -1],
    ["batter", "eye", "BB", 1],
    ["batter", "power", "HR", 1],
    ["batter", "power", "2B", 1],
    ["batter", "power", "slg", 1],
    ["batter", "contact", "avg", 1],
    ["batter", "speed", "3B", 1],
    ["batter", "speed", "avg", 1],
    ["pitcher", "stuff", "K", 1],
    ["pitcher", "stuff", "avg", -1],
    ["pitcher", "control", "BB", -1],
    ["pitcher", "control", "HBP", -1],
    ["pitcher", "movement", "HR", -1],
    ["pitcher", "movement", "avg", -1],
  ];

  it.each(cases)(
    "%s %s moves %s the right way, monotonically from 20 to 80",
    (side, key, stat, dir) => {
      const at = side === "batter" ? withBatter : withPitcher;
      let prev = at(key, 20)[stat];
      for (let v = 25; v <= 80; v += 5) {
        const cur = at(key, v)[stat];
        expect(dir * (cur - prev)).toBeGreaterThan(0);
        prev = cur;
      }
      expect(dir * (at(key, 70)[stat] - base[stat])).toBeGreaterThan(0);
    },
  );

  it("shows up in a sample too (70 vs 50 on the main ratings)", () => {
    const n = 40_000;
    const s = (b, p) => line(sample("direction", n, b, p).results);
    const avg = s(hitter(), pitcher());
    expect(s(hitter(50, { avoidK: 70 }), pitcher()).K).toBeLessThan(
      avg.K - 0.02,
    );
    expect(s(hitter(50, { eye: 70 }), pitcher()).BB).toBeGreaterThan(
      avg.BB + 0.01,
    );
    expect(s(hitter(50, { power: 70 }), pitcher()).HR).toBeGreaterThan(
      avg.HR + 0.007,
    );
    expect(s(hitter(), pitcher(50, { stuff: 70 })).K).toBeGreaterThan(
      avg.K + 0.02,
    );
  });
});

describe("plausibility at the extremes", () => {
  // Bounds (exact probabilities, platoon averaged out):
  // - best case, all-80 batter vs all-20 pitcher: AVG <= .400, OBP <= .500,
  //   SLG <= .800, HR <= 10% of PA, K >= 5%, BB <= 20%;
  // - worst case, all-20 batter vs all-80 pitcher: K <= 45%, AVG >= .100,
  //   OBP >= .130, BB >= 2%.
  // Real seasons rarely pass .400/.500 even for the best hitters, and a
  // weak hitter against an ace should strike out a lot, but not every time.
  it("80 batter vs 20 pitcher stays believable", () => {
    const l = line(neutral(hitter(80), pitcher(20)));
    expect(l.avg).toBeLessThanOrEqual(0.4);
    expect(l.obp).toBeLessThanOrEqual(0.5);
    expect(l.slg).toBeLessThanOrEqual(0.8);
    expect(l.HR).toBeLessThanOrEqual(0.1);
    expect(l.K).toBeGreaterThanOrEqual(0.05);
    expect(l.BB).toBeLessThanOrEqual(0.2);
  });

  it("20 batter vs 80 pitcher stays believable", () => {
    const l = line(neutral(hitter(20), pitcher(80)));
    expect(l.K).toBeLessThanOrEqual(0.45);
    expect(l.avg).toBeGreaterThanOrEqual(0.1);
    expect(l.obp).toBeGreaterThanOrEqual(0.13);
    expect(l.BB).toBeGreaterThanOrEqual(0.02);
  });

  it("better batters beat worse ones across the grid", () => {
    for (const p of [20, 50, 80]) {
      let prev = -1;
      for (let b = 20; b <= 80; b += 10) {
        const ops = line(neutral(hitter(b), pitcher(p))).ops;
        expect(ops).toBeGreaterThan(prev);
        prev = ops;
      }
    }
  });
});

describe("platoon", () => {
  const ops = (bats, throws) =>
    line(
      plateAppearanceProbabilities(
        hitter(50, {}, bats),
        pitcher(50, {}, throws),
      ).results,
    ).ops;

  it("opposite-handed does slightly better than same-handed", () => {
    const gap = ops("L", "R") - ops("R", "R");
    expect(gap).toBeGreaterThan(0.01);
    expect(gap).toBeLessThan(0.06);
    expect(ops("R", "L")).toBeGreaterThan(ops("L", "L"));
  });

  it("is symmetric between the two hands", () => {
    expect(ops("L", "R")).toBeCloseTo(ops("R", "L"), 12);
    expect(ops("L", "L")).toBeCloseTo(ops("R", "R"), 12);
  });

  it("gives switch hitters the favorable side against both hands", () => {
    expect(ops("S", "R")).toBeCloseTo(ops("L", "R"), 12);
    expect(ops("S", "L")).toBeCloseTo(ops("R", "L"), 12);
  });
});

describe("probabilities and results", () => {
  function randomMatchup(rng) {
    const r = () => rng.int(20, 80);
    const b = hitter(50, {}, rng.pick(["L", "R", "S"]));
    for (const k of Object.keys(b.true)) b.true[k] = r();
    const p = pitcher(50, {}, rng.pick(["L", "R"]));
    for (const k of Object.keys(p.true)) p.true[k] = r();
    return [b, p];
  }

  it("always sum to 1 and stay in (0, 1)", () => {
    const rng = createRng("sums");
    for (let i = 0; i < 500; i++) {
      const [b, p] = randomMatchup(rng);
      const defense = rng.float(0.8, 1.2);
      const { outcomes, results } = plateAppearanceProbabilities(b, p, {
        defense,
      });
      expect(Object.keys(outcomes)).toEqual([...OUTCOMES]);
      expect(Object.keys(results).sort()).toEqual([...PA_RESULTS].sort());
      const so = Object.values(outcomes).reduce((s, v) => s + v, 0);
      const sr = Object.values(results).reduce((s, v) => s + v, 0);
      expect(so).toBeCloseTo(1, 12);
      expect(sr).toBeCloseTo(1, 12);
      for (const v of Object.values(outcomes)) {
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThan(1);
      }
    }
  });

  it("every result is valid and battedBall fits the result", () => {
    const rng = createRng("valid");
    // Collect problems and assert once: 20,000 expect() calls are slow.
    const seen = new Set();
    const problems = [];
    let [b, p] = [hitter(), pitcher()];
    for (let i = 0; i < 20_000; i++) {
      if (i % 100 === 0) [b, p] = randomMatchup(rng);
      const { result, battedBall } = resolvePlateAppearance(rng, b, p);
      seen.add(result);
      const noBall = result === "K" || result === "BB" || result === "HBP";
      const ok =
        PA_RESULTS.includes(result) &&
        (noBall
          ? battedBall === null
          : BATTED_BALL_TYPES.includes(battedBall)) &&
        (result !== "HR" || battedBall === "FB" || battedBall === "LD") &&
        ((result !== "2B" && result !== "3B") || battedBall !== "PU");
      if (!ok) problems.push(`${result}/${battedBall}`);
    }
    expect(problems).toEqual([]);
    expect([...seen].sort()).toEqual([...PA_RESULTS].sort());
  });
});

describe("context", () => {
  it("defense scales hits on balls in play only", () => {
    const p = (defense) =>
      plateAppearanceProbabilities(hitter(), pitcher(), { defense }).outcomes;
    const avg = p(1);
    const weak = p(1.1);
    const strong = p(0.9);
    for (const k of ["1B_GB", "1B_AIR", "2B", "3B"]) {
      expect(weak[k]).toBeGreaterThan(avg[k]);
      expect(strong[k]).toBeLessThan(avg[k]);
    }
    // Non-hit outcomes keep their ratio to each other.
    expect(weak.K / weak.BB).toBeCloseTo(avg.K / avg.BB, 12);
    expect(weak.HR / weak.OUT_GB).toBeCloseTo(avg.HR / avg.OUT_GB, 12);
  });

  it("defaults defense to 1 and ignores unknown keys", () => {
    const seq = (context) => {
      const rng = createRng("ctx");
      return Array.from({ length: 300 }, () =>
        resolvePlateAppearance(rng, hitter(), pitcher(), context),
      );
    };
    const plain = seq(undefined);
    expect(seq({})).toEqual(plain);
    expect(seq({ defense: 1 })).toEqual(plain);
    expect(seq({ weather: "rain", inning: 9 })).toEqual(plain);
  });
});

describe("validation", () => {
  const rng = createRng("v");
  const call = (b, p, c) => () => resolvePlateAppearance(rng, b, p, c);

  it("rejects a non-hitter batter and a non-pitcher pitcher", () => {
    expect(call(pitcher(), pitcher())).toThrow(/batter must be a hitter/);
    expect(call(hitter(), hitter())).toThrow(/pitcher must be a pitcher/);
    expect(call(null, pitcher())).toThrow(/batter must be a player/);
    expect(call(hitter(), undefined)).toThrow(/pitcher must be a player/);
  });

  it("rejects bad handedness and ratings", () => {
    expect(call(hitter(50, {}, "X"), pitcher())).toThrow(/bats/);
    expect(call(hitter(), pitcher(50, {}, "S"))).toThrow(/throws/);
    expect(call(hitter(50, { power: undefined }), pitcher())).toThrow(
      /batter\.true\.power/,
    );
    expect(call(hitter(), pitcher(50, { stuff: 95 }))).toThrow(
      /pitcher\.true\.stuff/,
    );
    expect(call({ type: "hitter", bats: "R" }, pitcher())).toThrow(
      /batter\.true/,
    );
  });

  it("rejects a bad rng, context or defense", () => {
    expect(() => resolvePlateAppearance({}, hitter(), pitcher())).toThrow(
      /rng/,
    );
    expect(call(hitter(), pitcher(), null)).toThrow(/context/);
    for (const d of [0, -1, NaN, Infinity, "1"]) {
      expect(call(hitter(), pitcher(), { defense: d })).toThrow(/defense/);
    }
  });

  it("exposes a frozen tendency mapping", () => {
    expect(Object.isFrozen(PA_TENDENCIES)).toBe(true);
    expect(Object.isFrozen(PA_TENDENCIES.K.batter)).toBe(true);
  });
});
