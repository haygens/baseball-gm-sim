// Dev tool: generate a fixed-seed sample of players and print a summary,
// for tuning the constants in src/sim/generator.js.
// Usage: npm run sample [-- level [count [seed]]]
// Not part of `npm run check`.

import { generatePlayer } from "../src/sim/generator.js";
import { RATING_KEYS_BY_TYPE, overall } from "../src/sim/player.js";
import { createRng } from "../src/sim/rng.js";

const [level = "mlb", countArg = "1000", seed = "sample-p3"] =
  process.argv.slice(2);
const count = Number(countArg);

function stats(values) {
  const n = values.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  return { mean, sd, min: Math.min(...values), max: Math.max(...values) };
}

function corr(xs, ys) {
  const a = stats(xs);
  const b = stats(ys);
  let cov = 0;
  for (let i = 0; i < xs.length; i++)
    cov += (xs[i] - a.mean) * (ys[i] - b.mean);
  return cov / xs.length / (a.sd * b.sd);
}

const pct = (part, whole) => `${((100 * part) / whole).toFixed(1)}%`;

function countBy(players, fn) {
  const out = {};
  for (const p of players) out[fn(p)] = (out[fn(p)] ?? 0) + 1;
  return out;
}

function shares(players, fn) {
  return Object.entries(countBy(players, fn))
    .sort()
    .map(([k, v]) => `${k} ${pct(v, players.length)}`)
    .join(", ");
}

const rng = createRng(seed);
console.log(`Seed "${seed}", level ${level}, ${count} of each type\n`);

for (const type of ["hitter", "pitcher"]) {
  const players = [];
  for (let i = 0; i < count; i++) {
    players.push(generatePlayer(rng, { type, level }));
  }
  console.log(`== ${type}s ==`);
  console.log("rating     mean    sd  min max  70+   =20   =80");
  for (const key of RATING_KEYS_BY_TYPE[type]) {
    const values = players.map((p) => p.true[key]);
    const s = stats(values);
    const n70 = values.filter((v) => v >= 70).length;
    const n20 = values.filter((v) => v === 20).length;
    const n80 = values.filter((v) => v === 80).length;
    console.log(
      `${key.padEnd(9)} ${s.mean.toFixed(1).padStart(5)} ${s.sd.toFixed(1).padStart(5)}` +
        ` ${String(s.min).padStart(4)} ${String(s.max).padStart(3)}` +
        ` ${pct(n70, count).padStart(5)} ${pct(n20, count).padStart(5)} ${pct(n80, count).padStart(5)}`,
    );
  }
  const ov = stats(players.map(overall));
  console.log(
    `overall    ${ov.mean.toFixed(1)} sd ${ov.sd.toFixed(1)} (${ov.min}–${ov.max})`,
  );
  const ages = stats(players.map((p) => p.age));
  console.log(
    `age        ${ages.min}–${ages.max}, mean ${ages.mean.toFixed(1)}`,
  );
  const gap = stats(
    players.map((p) => {
      const keys = RATING_KEYS_BY_TYPE[type];
      return (
        keys.reduce((s, k) => s + p.potential[k] - p.true[k], 0) / keys.length
      );
    }),
  );
  console.log(`pot. gap   mean ${gap.mean.toFixed(1)} per rating`);
  console.log(`throws     ${shares(players, (p) => p.throws)}`);
  console.log(`bats       ${shares(players, (p) => p.bats)}`);
  console.log(
    `positions  ${Object.entries(countBy(players, (p) => p.position))
      .map(([k, v]) => `${k} ${v}`)
      .join(", ")}`,
  );
  if (type === "hitter") {
    const col = (k) => players.map((p) => p.true[k]);
    console.log(
      `corr       power~contact ${corr(col("power"), col("contact")).toFixed(2)},` +
        ` power~avoidK ${corr(col("power"), col("avoidK")).toFixed(2)},` +
        ` contact~eye ${corr(col("contact"), col("eye")).toFixed(2)}`,
    );
    const lefties = players.filter(
      (p) => p.throws === "L" && ["C", "2B", "3B", "SS"].includes(p.position),
    ).length;
    console.log(`L-throwing C/2B/3B/SS: ${lefties}`);
    const byPos = (pos, k) =>
      stats(
        players.filter((p) => p.position === pos).map((p) => p.true[k]),
      ).mean.toFixed(1);
    console.log(
      `profiles   fielding SS ${byPos("SS", "fielding")} / 1B ${byPos("1B", "fielding")};` +
        ` speed CF ${byPos("CF", "speed")} / C ${byPos("C", "speed")};` +
        ` power DH ${byPos("DH", "power")} / SS ${byPos("SS", "power")}`,
    );
  } else {
    const st = (pos) =>
      stats(
        players.filter((p) => p.position === pos).map((p) => p.true.stamina),
      );
    const sp = st("SP");
    const rp = st("RP");
    console.log(
      `stamina    SP mean ${sp.mean.toFixed(1)} (${sp.min}–${sp.max}), RP mean ${rp.mean.toFixed(1)} (${rp.min}–${rp.max})`,
    );
  }
  console.log("");
}
