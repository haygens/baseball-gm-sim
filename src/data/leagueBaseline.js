// League baseline: per-plate-appearance rates for a modern, MLB-like scoring
// environment. The plate appearance engine (src/sim/plateAppearance.js)
// treats these as the outcome rates of an all-50 batter against an all-50
// pitcher.
//
// Every number here is an APPROXIMATE LEAGUE-WIDE AGGREGATE, rounded, in the
// range of recent real seasons. None is copied from any player (CLAUDE.md
// Hard rule 3). Simplification: sacrifice flies and bunts are not modelled,
// so AB = PA - BB - HBP.
//
// Derived targets (checked by src/data/leagueBaseline.test.js):
//   BIP (balls in play, excluding HR) = 1 - K - BB - HBP - HR = 0.6490
//   hits on BIP = 1B + 2B + 3B                                 = 0.1915
//   BABIP = hits on BIP / BIP                                  = 0.2951
//   AB  = 1 - BB - HBP                                         = 0.9040
//   H   = hits on BIP + HR                                     = 0.2215
//   AVG = H / AB                                               = 0.2450
//   OBP = (H + BB + HBP) / PA                                  = 0.3175
//   TB  = 1B + 2*2B + 3*3B + 4*HR                              = 0.3635
//   SLG = TB / AB                                              = 0.4021
//   Slash line: .245 / .318 / .402

function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") deepFreeze(value);
  }
  return Object.freeze(obj);
}

export const LEAGUE_BASELINE = deepFreeze({
  // Per-PA outcome rates. They sum to exactly 1.
  rates: {
    K: 0.225, // strikeouts, approx. league aggregate (~22–23% of PA)
    BB: 0.085, // walks incl. intentional, approx. aggregate (~8–9%)
    HBP: 0.011, // hit by pitch, approx. aggregate (~1%)
    HR: 0.03, // home runs, approx. aggregate (~3%)
    "1B": 0.1435, // singles, approx. aggregate
    "2B": 0.044, // doubles, approx. aggregate
    "3B": 0.004, // triples, approx. aggregate (rare)
    OUT: 0.4575, // outs on balls in play: the remainder (BIP minus hits)
  },

  // How outs on balls in play split by batted-ball type. Approximate
  // aggregate shares, derived from rough league batted-ball mix (~43% GB,
  // ~21% LD, ~26% FB, ~10% PU of BIP) and rough hit rates by type. P5 uses
  // these for double plays (GB) and sacrifice flies (FB). Sum to 1.
  outBattedBall: {
    GB: 0.45, // ground-ball outs, approx. aggregate share
    FB: 0.32, // fly-ball outs, approx. aggregate share
    LD: 0.09, // line-drive outs, approx. aggregate share
    PU: 0.14, // popup outs (infield flies), approx. aggregate share
  },

  // Batted-ball type of each kind of hit. Approximate aggregate shares.
  // Each row sums to 1.
  hitBattedBall: {
    "1B": { GB: 0.35, LD: 0.5, FB: 0.12, PU: 0.03 }, // GB share incl. infield hits
    "2B": { GB: 0.15, LD: 0.5, FB: 0.35, PU: 0 },
    "3B": { GB: 0.1, LD: 0.4, FB: 0.5, PU: 0 },
    HR: { GB: 0, LD: 0.25, FB: 0.75, PU: 0 },
  },

  // Derived targets from the rates above (see the header comment).
  targets: {
    BABIP: 0.2951,
    AVG: 0.245,
    OBP: 0.3175,
    SLG: 0.4021,
  },
});
