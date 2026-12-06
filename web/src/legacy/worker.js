// Heavy lifting off the main thread: grading played hands, and the Exploit Lab solver.
//   {type:"grade", rec}                         → {type:"graded", id, grades}
//   {type:"lab", spot, profile, target}         → {type:"labProgress"} ... {type:"labReady", summary}
//   {type:"labView", path, lambda}              → {type:"labView", view}
import { ARCHETYPES } from "../core/bots.js";
import { gridLabel } from "../core/cards.js";
import { analyze, bucketSummary, RIVER_BUCKETS, riverBucket } from "../core/lock.js";
import { grade } from "../core/reader.js";
import { madeTable } from "../core/strength.js";
import { DECISION } from "../core/tree.js";

let lab = null;

const mix = (a, b, l) => Float64Array.from(a, (x, i) => (1 - l) * x + l * b[i]);

function setHero(l) {
  for (const [id, s] of lab.gto.hero) lab.solver.lock(id, mix(s, lab.br.get(id), l));
}

function labView(path, l) {
  const S = lab.solver;
  setHero(l);
  const r = S.inspect(path);
  const node = r.node;
  if (node.type !== DECISION) return { terminal: true, nodeId: node.id, folder: node.folder };
  const isHero = r.player === lab.hero;
  // the GTO strategy at this node for comparison (hero nodes), or GTO villain play (villain nodes)
  const gtoMap = isHero ? lab.gto.hero : lab.gto.vil;
  const gto = gtoMap.get(node.id), nA = node.actions.length, me = S.p[r.player];
  const pos = new Map(Array.from(me.idx, (ci, h) => [ci, h]));
  const table = madeTable(S.board);
  const hands = r.hands.map((h) => {
    const k = pos.get(h.combo);
    return { c: h.combo, g: gridLabel(h.combo), w: h.reach, s: h.strategy, gto: Array.from(gto.subarray(k * nA, k * nA + nA)), ev: h.ev, eq: h.equity, b: riverBucket(table[h.combo]) };
  });
  // bucket summaries under the current blend and under GTO (reach-weighted at this node)
  const reach = new Float64Array(me.n);
  for (const h of r.hands) reach[pos.get(h.combo)] = h.reach;
  const cur = bucketSummary(S, r.player, node.id, new Map([[node.id, S.average(node)]]), reach);
  const ref = bucketSummary(S, r.player, node.id, gtoMap, reach);
  return { nodeId: node.id, player: r.player, isHero, locked: !isHero, actions: r.actions, freq: r.freq, actionEV: r.actionEV, hands, buckets: { cur: cur.buckets, gto: ref.buckets } };
}

onmessage = (e) => {
  const m = e.data;
  try {
    if (m.type === "grade") {
      const prof = ARCHETYPES[m.rec.villain];
      const grades = grade(m.rec, prof).map(({ range, vsBet, ...d }) => ({ ...d, fold: vsBet?.fold, callP: vsBet?.call }));
      postMessage({ type: "graded", id: m.rec.id, grades });
    } else if (m.type === "lab") {
      const t0 = performance.now();
      lab = analyze({ spot: m.spot, profile: m.profile, target: m.target ?? 0.3, onProgress: (t, x) => postMessage({ type: "labProgress", t, expl: x }) });
      const tree = lab.solver.tree.nodes.map((n) => ({ id: n.id, type: n.type, player: n.player, actions: n.actions?.map((a) => a.label), children: n.children?.map((c) => c.id), folder: n.folder }));
      postMessage({ type: "labReady", ms: performance.now() - t0, summary: { iterations: lab.iterations, exploitability: lab.exploitability, ev: lab.ev, frontier: lab.frontier, hero: lab.hero, pot: lab.pot, buckets: RIVER_BUCKETS }, tree });
    } else if (m.type === "labView") {
      if (!lab) return;
      postMessage({ type: "labView", view: labView(m.path, m.lambda), lambda: m.lambda, path: m.path });
    }
  } catch (err) {
    postMessage({ type: "error", message: err.message, stack: err.stack });
  }
};
