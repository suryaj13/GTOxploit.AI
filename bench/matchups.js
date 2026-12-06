// every archetype vs every other: bb/100 for the row player. node bench/matchups.js [hands]
import { ARCHETYPES, botAct } from "../web/src/core/bots.js";
import { BB, act, mulberry32, newHand, shuffled } from "../web/src/core/holdem.js";
const N = +(process.argv[2] || 4000), keys = Object.keys(ARCHETYPES), rng = mulberry32(3);
const out = {};
for (const a of keys) { out[a] = {}; for (const b of keys) {
  if (a === b) { out[a][b] = 0; continue; }
  let net = 0;
  for (let i = 0; i < N; i++) {
    const deck = shuffled(rng);
    for (const btn of [0, 1]) { // duplicate: same cards, both seats
      const s = newHand({ button: btn, deck });
      while (!s.done) act(s, botAct(s, ARCHETYPES[s.toAct === 0 ? a : b], rng));
      net += s.result[0];
    }
  }
  out[a][b] = +(net / BB / (2 * N) * 100).toFixed(1);
}}
console.table(out);
