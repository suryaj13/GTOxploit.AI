// Measure each archetype's stats by simulating it vs the whole field. → web/src/core/reference-stats.js
import { writeFileSync } from "node:fs";
import { ARCHETYPES } from "../web/src/core/bots.js";
import { mulberry32 } from "../web/src/core/holdem.js";
import { simulate } from "../web/src/core/sim.js";
import { profile } from "../web/src/core/stats.js";
const keys = Object.keys(ARCHETYPES), out = {};
for (const k of keys) {
  const recs = simulate(k, keys, 6000, mulberry32(42));
  const { stats } = profile(recs);
  const { samples, ...rest } = stats;
  out[k] = Object.fromEntries(Object.entries(rest).map(([a, b]) => [a, b == null || !isFinite(b) ? b : +b.toFixed(3)]));
  console.log(k, JSON.stringify(out[k]));
}
writeFileSync("web/src/core/reference-stats.js", "// measured by bench/reference_stats.js: each archetype vs the whole field, 6,000 hands\nexport const REFERENCE = " + JSON.stringify(out, null, 1) + ";\n");
