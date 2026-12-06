import test from "node:test";
import assert from "node:assert/strict";
import { analyze, PROFILES, SPOTS, bucketSummary } from "../web/src/core/lock.js";
import { comboStr } from "../web/src/core/cards.js";

const allBuckets = (f) => ({ name: "custom", sizing: "small", strong: f, good: f, weak: f, air: f });
const rootStrat = (r, which = "br") => {
  const s = r[which === "br" ? "br" : "gto"].get ? (which === "br" ? r.br : r.gto.hero) : null;
  const root = r.solver.tree.root, me = r.solver.p[r.hero], nA = root.actions.length, m = s.get(root.id), out = {};
  for (let h = 0; h < me.n; h++) { const c = comboStr(me.idx[h]); out[c] = root.actions.map((a, i) => [a.label, m[h * nA + i]]); }
  return out;
};
const betFreq = (strat, pred) => { const e = Object.entries(strat).filter(([c]) => pred(c)); return e.reduce((t, [, a]) => t + a.find(([l]) => l.startsWith("bet"))[1], 0) / e.length; };

test("vs a player who always calls, the exploit stops bluffing and keeps value-betting", () => {
  const r = analyze({ spot: SPOTS.toy, profile: allBuckets({ bet: 0, fold: 0, call: 1, raise: 0 }) });
  const s = rootStrat(r);
  assert.equal(betFreq(s, (c) => c.includes("A") && c.split("A").length === 3), 1, "AA bets");
  assert.equal(betFreq(s, (c) => c.includes("J")), 0, "JT never bluffs");
  assert.ok(r.ev.exploitVsLocked > r.ev.gtoVsLocked);
});

test("vs a player who always folds, the exploit bets every hand", () => {
  const r = analyze({ spot: SPOTS.toy, profile: allBuckets({ bet: 0, fold: 1, call: 0, raise: 0 }) });
  const s = rootStrat(r);
  assert.equal(betFreq(s, (c) => c.includes("J")), 1, "every bluff bets (AA is indifferent: it wins the pot either way)");
  // equilibrium EV is unchanged by the lock; the exploit can only gain
  assert.ok(r.ev.exploitVsLocked >= r.ev.gtoVsLocked - 1e-9 && r.ev.gtoVsLocked >= r.ev.gtoVsGto - 0.005 * r.pot, "GTO never loses to a lock (up to solve precision)");
});

test("frontier: more exploitation earns more vs the lock and risks more vs a counter-adjuster", () => {
  const r = analyze({ spot: SPOTS.btn_vs_bb_srp, profile: PROFILES.station, maxIter: 400 });
  const f = r.frontier;
  assert.ok(f[10].ev >= f[0].ev - 1e-9, "full exploit beats GTO vs the lock");
  assert.ok(f[10].risk >= f[0].risk - 1e-6);
  assert.ok(Math.abs(f[0].risk) < 0.05 * r.pot, "GTO is (nearly) unexploitable");
  const sum = bucketSummary(r.solver, r.hero, 1, r.br); // a node exists
  assert.ok(sum.labels.length >= 2);
});
