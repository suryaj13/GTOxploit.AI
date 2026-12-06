// Monte Carlo heads-up equity of each of the 169 starting-hand classes vs a random hand.
// node bench/preflop_table.js → web/src/core/preflop-table.js
import { writeFileSync } from "node:fs";
import { COMBOS, evaluate, gridLabel } from "../web/src/core/cards.js";
import { mulberry32 } from "../web/src/core/holdem.js";
const rng = mulberry32(7), N = 20000;
const classes = new Map();
COMBOS.forEach(([a, b], i) => { const l = gridLabel(i); if (!classes.has(l)) classes.set(l, [a, b]); });
const out = {};
for (const [label, [a, b]] of classes) {
  let w = 0;
  for (let t = 0; t < N; t++) {
    const used = new Set([a, b]), draw = () => { let c; do c = Math.floor(rng() * 52); while (used.has(c)); used.add(c); return c; };
    const o = [draw(), draw()], board = [draw(), draw(), draw(), draw(), draw()];
    const x = evaluate([a, b, ...board]), y = evaluate([...o, ...board]);
    w += x > y ? 1 : x === y ? 0.5 : 0;
  }
  out[label] = +(w / N).toFixed(4);
}
writeFileSync("web/src/core/preflop-table.js", "// heads-up equity vs a random hand, 20k Monte Carlo trials per class (bench/preflop_table.js)\nexport const PREFLOP_EQUITY = " + JSON.stringify(out) + ";\n");
const sorted = Object.entries(out).sort((a, b) => b[1] - a[1]);
console.log(sorted.slice(0, 5), sorted.slice(-3));
