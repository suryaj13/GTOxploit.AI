// Node locking on river spots: describe how a player actually plays (by hand-strength bucket),
// pin that strategy into the solver, and compute GTO vs maximally exploitative play against it.
import { parseBoard } from "./cards.js";
import { parseRange } from "./range.js";
import { Solver } from "./solver.js";
import { madeTable } from "./strength.js";
import { DECISION, buildTree } from "./tree.js";

export const RIVER_BUCKETS = ["strong", "good", "weak", "air"];
export const BUCKET_INFO = {
  strong: "top 15% of all hands on this board (nut-ish)",
  good: "top 15-40%: solid value, top pair+",
  weak: "40-65%: bluff-catchers, weak pairs",
  air: "bottom 35%: missed draws, nothing",
};
export const riverBucket = (pct) => (pct >= 0.85 ? "strong" : pct >= 0.6 ? "good" : pct >= 0.35 ? "weak" : "air");

// A lock profile: what the player does with each bucket when it can bet, and when it faces a bet.
// sizing: "small" | "large" | "mixed" picks among the tree's bet / raise sizes.
const P = (bet, faceFold, faceCall, faceRaise) => ({ bet, fold: faceFold, call: faceCall, raise: faceRaise });
export const PROFILES = {
  station: { name: "Calling Station", sizing: "small", sizeSens: 0.5,
    strong: P(0.55, 0, 0.9, 0.1), good: P(0.2, 0.05, 0.95, 0), weak: P(0.02, 0.2, 0.8, 0), air: P(0.02, 0.6, 0.4, 0) },
  nit: { name: "Nit", sizing: "small", sizeSens: 1.5,
    strong: P(0.75, 0.05, 0.75, 0.2), good: P(0.25, 0.6, 0.4, 0), weak: P(0, 0.95, 0.05, 0), air: P(0, 1, 0, 0) },
  maniac: { name: "Maniac", sizing: "large", sizeSens: 0.4,
    strong: P(0.95, 0, 0.4, 0.6), good: P(0.85, 0.05, 0.75, 0.2), weak: P(0.6, 0.35, 0.55, 0.1), air: P(0.7, 0.7, 0.05, 0.25) },
  tag: { name: "TAG Reg", sizing: "mixed",
    strong: P(0.9, 0, 0.6, 0.4), good: P(0.6, 0.2, 0.8, 0), weak: P(0.05, 0.6, 0.4, 0), air: P(0.3, 1, 0, 0) },
  overfolder: { name: "Overfolds to bets", sizing: "mixed",
    strong: P(0.8, 0, 0.8, 0.2), good: P(0.5, 0.5, 0.5, 0), weak: P(0.05, 0.9, 0.1, 0), air: P(0.2, 1, 0, 0) },
  neverbluffs: { name: "Never bluffs the river", sizing: "mixed",
    strong: P(0.9, 0, 0.6, 0.4), good: P(0.5, 0.2, 0.8, 0), weak: P(0, 0.55, 0.45, 0), air: P(0, 1, 0, 0) },
};

export const SPOTS = {
  btn_vs_bb_srp: {
    name: "SRP · BB checks to BTN · dry K-high river", hero: 1, board: "Ks 9h 6d 3c 2s",
    oop: "22+,A2s+,K2s+,Q4s+,J6s+,T6s+,96s+,85s+,75s+,64s+,54s,A2o+,K8o+,Q9o+,J9o+,T9o",
    ip: "22+,A2s+,K5s+,Q8s+,J8s+,T8s+,97s+,87s,76s,65s,A5o+,K9o+,QTo+,JTo",
    tree: { pot: 6.5, stack: 47, oopBets: [0.75], ipBets: [0.33, 0.75, 1.25], raises: [0.6], maxRaises: 1, allIn: true },
  },
  bb_vs_btn_bluffcatch: {
    name: "SRP · you're OOP in the BB · flush-completing river", hero: 0, board: "Jh Th 7c 4h 2d",
    oop: "22-99,A2s+,K9s+,Q9s+,J8s+,T8s+,97s+,86s+,75s+,64s+,54s,A8o+,KTo+,QTo+,JTo,T9o",
    ip: "22+,A2s+,K7s+,Q8s+,J8s+,T8s+,97s+,87s,76s,65s,A7o+,KTo+,QTo+,JTo",
    tree: { pot: 6.5, stack: 47, oopBets: [0.5, 1.0], ipBets: [0.5, 1.0], raises: [0.75], maxRaises: 1, allIn: true },
  },
  three_bet_pot: {
    name: "3-bet pot · you 3-bet in position · paired river", hero: 1, board: "Qd 8s 8c 5h 2s",
    oop: "TT+,AJs+,KQs,AQo+,99,88,ATs,KJs,QJs,JTs,A5s,A4s",
    ip: "QQ+,AQs+,AKo,JJ,TT,AJs,KQs,A5s,A4s,KJs,QJs,JTs,T9s",
    tree: { pot: 22, stack: 78, oopBets: [0.5], ipBets: [0.33, 0.75, 1.5], raises: [0.75], maxRaises: 1, allIn: true },
  },
  toy: {
    name: "Toy game · polarized vs bluff-catcher", hero: 0, board: "Ks 9s 7h 3d 2c",
    oop: "AA,JT", ip: "KQ",
    tree: { pot: 10, stack: 100, oopBets: [1.0], ipBets: [], raises: [], maxRaises: 0, allIn: false },
  },
};

// Turn a profile into a locked strategy for every decision node of `player`.
export function buildLocks(solver, player, profile) {
  const table = madeTable(solver.board), me = solver.p[player], out = new Map();
  const buckets = Array.from(me.idx, (ci) => riverBucket(table[ci]));
  for (const node of solver.tree.nodes) {
    if (node.type !== DECISION || node.player !== player) continue;
    const labels = node.actions.map((a) => a.label), nA = labels.length;
    const aggr = labels.map((l, i) => (/^(bet|raise|all-in)/.test(l) ? i : -1)).filter((i) => i >= 0);
    const pick = pickSizes(aggr, node, profile.sizing);
    const iFold = labels.indexOf("fold"), iPass = labels.findIndex((l) => l === "check" || l.startsWith("call"));
    const s = new Float64Array(me.n * nA);
    const owe = node.contrib[1 - player] - node.contrib[player];
    const frac = owe > 0 ? owe / (solver.pot + 2 * node.contrib[player]) : 0; // bet size as a fraction of the pot it was bet into
    const sens = profile.sizeSens ?? 1;
    for (let h = 0; h < me.n; h++) {
      const b = profile[buckets[h]];
      const row = new Float64Array(nA);
      if (iFold >= 0) { // facing a bet: non-nut hands call overbets less (sizeSens per profile)
        const raise = aggr.length ? b.raise : 0;
        const keep = buckets[h] === "strong" ? 1 : Math.min(1, 1 / frac) ** sens;
        const call = b.call * keep;
        row[iFold] += b.fold + (b.call - call); row[iPass] += call + (aggr.length ? 0 : b.raise);
        pick.forEach(([i, w]) => (row[i] += raise * w));
      } else {
        const bet = aggr.length ? b.bet : 0;
        row[iPass] += 1 - bet;
        pick.forEach(([i, w]) => (row[i] += bet * w));
      }
      const t = row.reduce((x, y) => x + y, 0) || 1;
      for (let a = 0; a < nA; a++) s[h * nA + a] = row[a] / t;
    }
    out.set(node.id, s);
  }
  return out;
}
function pickSizes(aggr, node, sizing) {
  if (!aggr.length) return [];
  const amt = (i) => node.actions[i].amount;
  const sorted = [...aggr].sort((a, b) => amt(a) - amt(b));
  if (sizing === "small") return [[sorted[0], 1]];
  if (sizing === "large") return [[sorted[sorted.length - 1], 1]];
  const sized = sorted.filter((i) => !node.actions[i].label.startsWith("all-in")); // mixed: real sizes, no shoves
  const use = sized.length ? sized : sorted;
  return use.map((i) => [i, 1 / use.length]);
}

const mix = (a, b, l) => Float64Array.from(a, (x, i) => (1 - l) * x + l * b[i]);

// The whole analysis the Exploit Lab shows. Pot-relative numbers are converted to bb at the end.
export function analyze({ spot, profile, algorithm = "dcfr", target = 0.3, maxIter = 800, onProgress }) {
  const tree = buildTree(spot.tree);
  const solver = new Solver({ board: parseBoard(spot.board), tree, ranges: [parseRange(spot.oop), parseRange(spot.ip)], algorithm });
  const hero = spot.hero, vil = 1 - hero, pot = spot.tree.pot;
  let expl = Infinity;
  while (solver.t < maxIter) {
    solver.iterate(10);
    expl = solver.exploitability();
    onProgress?.(solver.t, expl);
    if (expl <= target) break;
  }
  const gto = { hero: solver.snapshot(hero), vil: solver.snapshot(vil) };
  const evGTOvsGTO = solver.rangeValue(hero);

  const locks = buildLocks(solver, vil, profile);
  for (const [id, s] of locks) solver.lock(id, s);
  const lockHero = (strat) => { for (const [id, s] of strat) solver.lock(id, s); };
  const unlockHero = () => { for (const id of gto.hero.keys()) solver.locks.delete(id); };

  lockHero(gto.hero);
  const evGTOvsLocked = solver.rangeValue(hero);
  unlockHero();
  const br = solver.bestResponse(hero);

  // frontier: blend GTO → max exploit; EV vs the locked player, and what a counter-adjusting player wins back
  const frontier = [];
  for (let k = 0; k <= 10; k++) {
    const l = k / 10, strat = new Map([...gto.hero].map(([id, s]) => [id, mix(s, br.get(id), l)]));
    lockHero(strat);
    const ev = solver.rangeValue(hero);
    for (const id of locks.keys()) solver.locks.delete(id);
    const counter = -solver.rangeValue(vil, vil); // villain best-responds to the blended hero
    const risk = evGTOvsGTO - counter;
    for (const [id, s] of locks) solver.lock(id, s);
    frontier.push({ l, ev: ev + pot / 2, risk });
    unlockHero();
  }
  lockHero(br);
  const evExploit = solver.rangeValue(hero);
  return {
    solver, hero, vil, pot, iterations: solver.t, exploitability: expl, gto, br, locks,
    ev: { gtoVsGto: evGTOvsGTO + pot / 2, gtoVsLocked: evGTOvsLocked + pot / 2, exploitVsLocked: evExploit + pot / 2 },
    frontier,
  };
}

// Summaries by bucket: how often hero takes each action class, GTO vs exploit, at a node.
export function bucketSummary(solver, player, nodeId, stratMap, reach) {
  const node = solver.tree.nodes[nodeId], me = solver.p[player], nA = node.actions.length, table = madeTable(solver.board);
  const s = stratMap.get(nodeId), out = {};
  for (const b of RIVER_BUCKETS) out[b] = { w: 0, a: new Array(nA).fill(0) };
  for (let h = 0; h < me.n; h++) {
    const w = reach ? reach[h] : me.weight[h]; if (w <= 0) continue;
    const o = out[riverBucket(table[me.idx[h]])];
    o.w += w; for (let a = 0; a < nA; a++) o.a[a] += w * s[h * nA + a];
  }
  for (const b of RIVER_BUCKETS) if (out[b].w) out[b].a = out[b].a.map((x) => x / out[b].w);
  return { labels: node.actions.map((a) => a.label), buckets: out };
}
