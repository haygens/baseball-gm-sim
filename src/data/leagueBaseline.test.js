import { describe, expect, it } from "vitest";
import { LEAGUE_BASELINE } from "./leagueBaseline.js";

const { rates, outBattedBall, hitBattedBall, targets } = LEAGUE_BASELINE;
const sum = (obj) => Object.values(obj).reduce((s, v) => s + v, 0);

describe("LEAGUE_BASELINE", () => {
  it("is deeply frozen", () => {
    expect(Object.isFrozen(LEAGUE_BASELINE)).toBe(true);
    expect(Object.isFrozen(rates)).toBe(true);
    expect(Object.isFrozen(hitBattedBall["2B"])).toBe(true);
  });

  it("has per-PA rates that sum to 1", () => {
    expect(Object.keys(rates).sort()).toEqual(
      ["1B", "2B", "3B", "BB", "HBP", "HR", "K", "OUT"].sort(),
    );
    expect(sum(rates)).toBeCloseTo(1, 12);
    for (const v of Object.values(rates)) expect(v).toBeGreaterThan(0);
  });

  it("has batted-ball splits that sum to 1", () => {
    expect(sum(outBattedBall)).toBeCloseTo(1, 12);
    for (const row of Object.values(hitBattedBall)) {
      expect(sum(row)).toBeCloseTo(1, 12);
    }
  });

  it("matches its derived targets", () => {
    const ab = 1 - rates.BB - rates.HBP;
    const bipHits = rates["1B"] + rates["2B"] + rates["3B"];
    const h = bipHits + rates.HR;
    const tb = rates["1B"] + 2 * rates["2B"] + 3 * rates["3B"] + 4 * rates.HR;
    const bip = 1 - rates.K - rates.BB - rates.HBP - rates.HR;
    expect(bipHits / bip).toBeCloseTo(targets.BABIP, 4);
    expect(h / ab).toBeCloseTo(targets.AVG, 4);
    expect(h + rates.BB + rates.HBP).toBeCloseTo(targets.OBP, 4);
    expect(tb / ab).toBeCloseTo(targets.SLG, 4);
  });

  it("stays in a modern MLB-like range", () => {
    expect(rates.K).toBeGreaterThanOrEqual(0.21);
    expect(rates.K).toBeLessThanOrEqual(0.24);
    expect(rates.BB).toBeGreaterThanOrEqual(0.075);
    expect(rates.BB).toBeLessThanOrEqual(0.095);
    expect(targets.AVG).toBeGreaterThan(0.235);
    expect(targets.AVG).toBeLessThan(0.255);
    expect(targets.OBP).toBeGreaterThan(0.305);
    expect(targets.OBP).toBeLessThan(0.325);
    expect(targets.SLG).toBeGreaterThan(0.385);
    expect(targets.SLG).toBeLessThan(0.415);
  });
});
