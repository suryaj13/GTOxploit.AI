// Range-vs-range CFR for a heads-up river spot.
//
// Every traversal works on whole ranges at once: a recursive call gets the traverser's reach
// vector and the opponent's reach vector, and returns a counterfactual value for every one of
// the traverser's hands. Terminals are where the work is, and they're done in O(n) with
// card removal handled exactly (see foldValues / showdownValues), instead of O(n^2) over all
// hand pairs. `naiveTerminals: true` switches to the O(n^2) reference for tests and benchmarks.
//
// Utilities are zero-sum: each player's payoff is measured relative to owning half the
// starting pot. Reported EVs add pot/2 back, so they read as "chips this hand wins".

import { COMBOS, COMBO_INDEX, evaluate } from "./cards.js";
import { liveCombos } from "./range.js";
import { DECISION, FOLD, SHOWDOWN } from "./tree.js";

export const ALGORITHMS = {
  cfr: "vanilla CFR",
  "cfr+": "CFR+",
  dcfr: "Discounted CFR (α=1.5, β=0, γ=2)",
};

export class Solver {
  constructor({ board, ranges, tree, algorithm = "dcfr", naiveTerminals = false }) {
    if (board.length !== 5) throw new Error("river solver needs a 5-card board");
    this.board = board;
    this.tree = tree;
    this.pot = tree.config.pot;
    this.algorithm = algorithm;
    this.naive = naiveTerminals;
    this.t = 0;
    this.p = [0, 1].map((i) => {
      const live = liveCombos(ranges[i], board);
      if (!live.idx.length) throw new Error(`${i === 0 ? "OOP" : "IP"} range has no combos left on this board`);
      const n = live.idx.length;
      const c1 = new Int8Array(n), c2 = new Int8Array(n), strength = new Float64Array(n);
      for (let h = 0; h < n; h++) {
        const [a, b] = COMBOS[live.idx[h]];
        c1[h] = a; c2[h] = b;
        strength[h] = evaluate([a, b, ...board]);
      }
      const order = Int32Array.from([...Array(n).keys()].sort((x, y) => strength[x] - strength[y]));
      return { idx: live.idx, weight: live.weight, n, c1, c2, strength, order };
    });
    // same[p][h] = index of the identical combo in the opponent's list (or -1)
    this.same = [0, 1].map((p) => {
      const o = this.p[1 - p], pos = new Int32Array(COMBOS.length).fill(-1);
      o.idx.forEach((ci, k) => { pos[ci] = k; });
      return Int32Array.from(this.p[p].idx, (ci) => pos[ci]);
    });
    this.data = new Map();
    for (const node of tree.nodes) {
      if (node.type !== DECISION) continue;
      const size = this.p[node.player].n * node.actions.length;
      this.data.set(node.id, { regret: new Float64Array(size), strat: new Float64Array(size) });
    }
    this.history = [];
    this.locks = new Map(); // nodeId -> fixed strategy (node locking)
  }

  // Node locking: pin one player's strategy at a node (hands x actions, rows sum to 1).
  lock(nodeId, strategy) { this.locks.set(nodeId, Float64Array.from(strategy)); }
  unlockAll() { this.locks.clear(); }

  // -- terminals ---------------------------------------------------------------------------------
  // sum of opponent reach over hands that don't share a card with each of p's hands
  compatible(p, oppReach) {
    const me = this.p[p], op = this.p[1 - p], same = this.same[p];
    const card = new Float64Array(52);
    let total = 0;
    for (let k = 0; k < op.n; k++) { const r = oppReach[k]; total += r; card[op.c1[k]] += r; card[op.c2[k]] += r; }
    const out = new Float64Array(me.n);
    for (let h = 0; h < me.n; h++) {
      out[h] = total - card[me.c1[h]] - card[me.c2[h]] + (same[h] >= 0 ? oppReach[same[h]] : 0);
    }
    return out;
  }

  foldValues(p, node, oppReach) {
    const payoff = node.folder === p ? -(node.contrib[p] + this.pot / 2) : node.contrib[1 - p] + this.pot / 2;
    const comp = this.naive ? this.naiveCompatible(p, oppReach) : this.compatible(p, oppReach);
    for (let h = 0; h < comp.length; h++) comp[h] *= payoff;
    return comp;
  }

  // win - lose reach per hand via two sorted sweeps with per-card running sums (exact blockers)
  showdownValues(p, node, oppReach) {
    if (this.naive) return this.naiveShowdown(p, node, oppReach);
    const me = this.p[p], op = this.p[1 - p];
    const payoff = this.pot / 2 + node.contrib[p];
    const out = new Float64Array(me.n);
    const card = new Float64Array(52);
    let total = 0, j = 0;
    for (let i = 0; i < me.n; i++) { // ascending: opp hands strictly weaker
      const h = me.order[i], s = me.strength[h];
      while (j < op.n && op.strength[op.order[j]] < s) {
        const k = op.order[j++], r = oppReach[k];
        total += r; card[op.c1[k]] += r; card[op.c2[k]] += r;
      }
      out[h] = total - card[me.c1[h]] - card[me.c2[h]];
    }
    card.fill(0); total = 0; j = op.n - 1;
    for (let i = me.n - 1; i >= 0; i--) { // descending: opp hands strictly stronger
      const h = me.order[i], s = me.strength[h];
      while (j >= 0 && op.strength[op.order[j]] > s) {
        const k = op.order[j--], r = oppReach[k];
        total += r; card[op.c1[k]] += r; card[op.c2[k]] += r;
      }
      out[h] = (out[h] - (total - card[me.c1[h]] - card[me.c2[h]])) * payoff;
    }
    return out;
  }

  naiveCompatible(p, oppReach) {
    const me = this.p[p], op = this.p[1 - p], out = new Float64Array(me.n);
    for (let h = 0; h < me.n; h++) for (let k = 0; k < op.n; k++) {
      if (me.c1[h] === op.c1[k] || me.c1[h] === op.c2[k] || me.c2[h] === op.c1[k] || me.c2[h] === op.c2[k]) continue;
      out[h] += oppReach[k];
    }
    return out;
  }

  naiveShowdown(p, node, oppReach) {
    const me = this.p[p], op = this.p[1 - p], out = new Float64Array(me.n);
    const payoff = this.pot / 2 + node.contrib[p];
    for (let h = 0; h < me.n; h++) for (let k = 0; k < op.n; k++) {
      if (me.c1[h] === op.c1[k] || me.c1[h] === op.c2[k] || me.c2[h] === op.c1[k] || me.c2[h] === op.c2[k]) continue;
      const d = me.strength[h] - op.strength[k];
      out[h] += d > 0 ? oppReach[k] : d < 0 ? -oppReach[k] : 0;
    }
    for (let h = 0; h < me.n; h++) out[h] *= payoff;
    return out;
  }

  // -- strategies ------------------------------------------------------------------------------------
  current(node) {
    if (this.locks.has(node.id)) return this.locks.get(node.id);
    const { regret } = this.data.get(node.id), nA = node.actions.length, n = this.p[node.player].n;
    const s = new Float64Array(n * nA);
    for (let h = 0; h < n; h++) {
      let sum = 0;
      for (let a = 0; a < nA; a++) { const r = regret[h * nA + a]; if (r > 0) sum += r; }
      for (let a = 0; a < nA; a++) {
        const r = regret[h * nA + a];
        s[h * nA + a] = sum > 0 ? (r > 0 ? r / sum : 0) : 1 / nA;
      }
    }
    return s;
  }

  average(node) {
    if (this.locks.has(node.id)) return this.locks.get(node.id);
    const { strat } = this.data.get(node.id), nA = node.actions.length, n = this.p[node.player].n;
    const s = new Float64Array(n * nA);
    for (let h = 0; h < n; h++) {
      let sum = 0;
      for (let a = 0; a < nA; a++) sum += strat[h * nA + a];
      for (let a = 0; a < nA; a++) s[h * nA + a] = sum > 0 ? strat[h * nA + a] / sum : 1 / nA;
    }
    return s;
  }

  // -- CFR traversal ------------------------------------------------------------------------------------
  cfr(p, node, own, opp) {
    if (node.type === FOLD) return this.foldValues(p, node, opp);
    if (node.type === SHOWDOWN) return this.showdownValues(p, node, opp);
    const nA = node.actions.length;
    const sigma = this.current(node);
    if (node.player === p) {
      const n = this.p[p].n, vals = [], v = new Float64Array(n);
      for (let a = 0; a < nA; a++) {
        const childOwn = new Float64Array(n);
        for (let h = 0; h < n; h++) childOwn[h] = own[h] * sigma[h * nA + a];
        vals.push(this.cfr(p, node.children[a], childOwn, opp));
      }
      for (let h = 0; h < n; h++) for (let a = 0; a < nA; a++) v[h] += sigma[h * nA + a] * vals[a][h];
      this.update(node, sigma, vals, v, own);
      return v;
    }
    const no = this.p[1 - p].n, v = new Float64Array(this.p[p].n);
    for (let a = 0; a < nA; a++) {
      const childOpp = new Float64Array(no);
      for (let k = 0; k < no; k++) childOpp[k] = opp[k] * sigma[k * nA + a];
      const va = this.cfr(p, node.children[a], own, childOpp);
      for (let h = 0; h < va.length; h++) v[h] += va[h];
    }
    return v;
  }

  update(node, sigma, vals, v, own) {
    if (this.locks.has(node.id)) return;
    const { regret, strat } = this.data.get(node.id), nA = node.actions.length, n = v.length, t = this.t;
    const alg = this.algorithm;
    const posW = alg === "dcfr" ? t ** 1.5 / (t ** 1.5 + 1) : 1;
    const negW = alg === "dcfr" ? 0.5 : 1;
    const stratDecay = alg === "dcfr" ? (t / (t + 1)) ** 2 : 1;
    const stratW = alg === "cfr+" ? t : 1;
    for (let h = 0; h < n; h++) for (let a = 0; a < nA; a++) {
      const i = h * nA + a;
      let r = regret[i] + vals[a][h] - v[h];
      if (alg === "cfr+") r = Math.max(r, 0);
      else if (alg === "dcfr") r *= r > 0 ? posW : negW;
      regret[i] = r;
      strat[i] = strat[i] * stratDecay + stratW * own[h] * sigma[i];
    }
  }

  iterate(count = 1) {
    for (let c = 0; c < count; c++) {
      this.t += 1;
      for (const p of [0, 1]) this.cfr(p, this.tree.root, this.p[p].weight, this.p[1 - p].weight);
    }
  }

  // -- evaluation --------------------------------------------------------------------------------------
  // expected values with both players on their average strategy (or best response for `brFor`)
  value(p, node, opp, brFor = -1) {
    if (node.type === FOLD) return this.foldValues(p, node, opp);
    if (node.type === SHOWDOWN) return this.showdownValues(p, node, opp);
    const nA = node.actions.length, sigma = this.average(node);
    if (node.player === p) {
      const n = this.p[p].n, vals = node.children.map((c) => this.value(p, c, opp, brFor)), v = new Float64Array(n);
      for (let h = 0; h < n; h++) {
        if (brFor === p) { let best = -Infinity; for (let a = 0; a < nA; a++) best = Math.max(best, vals[a][h]); v[h] = best; }
        else for (let a = 0; a < nA; a++) v[h] += sigma[h * nA + a] * vals[a][h];
      }
      return v;
    }
    const no = this.p[1 - p].n, v = new Float64Array(this.p[p].n);
    for (let a = 0; a < nA; a++) {
      const childOpp = new Float64Array(no);
      for (let k = 0; k < no; k++) childOpp[k] = opp[k] * sigma[k * nA + a];
      const va = this.value(p, node.children[a], childOpp, brFor);
      for (let h = 0; h < va.length; h++) v[h] += va[h];
    }
    return v;
  }

  // Exact best response for player p against the other player's average (or locked) strategy.
  // Returns nodeId -> pure strategy (hands x actions) for every one of p's decision nodes.
  bestResponse(p) {
    const out = new Map();
    const walk = (node, opp) => {
      if (node.type === FOLD) return this.foldValues(p, node, opp);
      if (node.type === SHOWDOWN) return this.showdownValues(p, node, opp);
      const nA = node.actions.length;
      if (node.player === p) {
        const n = this.p[p].n, vals = node.children.map((c) => walk(c, opp)), v = new Float64Array(n), s = new Float64Array(n * nA);
        for (let h = 0; h < n; h++) {
          let best = 0;
          for (let a = 1; a < nA; a++) if (vals[a][h] > vals[best][h] + 1e-9) best = a;
          s[h * nA + best] = 1; v[h] = vals[best][h];
        }
        out.set(node.id, s);
        return v;
      }
      const sigma = this.average(node), no = this.p[1 - p].n, v = new Float64Array(this.p[p].n);
      for (let a = 0; a < nA; a++) {
        const childOpp = new Float64Array(no);
        for (let k = 0; k < no; k++) childOpp[k] = opp[k] * sigma[k * nA + a];
        const va = walk(node.children[a], childOpp);
        for (let h = 0; h < va.length; h++) v[h] += va[h];
      }
      return v;
    };
    walk(this.tree.root, this.p[1 - p].weight);
    return out;
  }

  // range-level EV for player p (chips, relative to owning half the pot) with current strategies/locks
  rangeValue(p, brFor = -1) {
    const v = this.value(p, this.tree.root, this.p[1 - p].weight, brFor);
    return this.p[p].weight.reduce((s, w, h) => s + w * v[h], 0) / this.pairMass;
  }

  // per-node average strategies for player p (to save a solution before locking)
  snapshot(p) {
    const out = new Map();
    for (const node of this.tree.nodes) if (node.type === DECISION && node.player === p) out.set(node.id, this.average(node));
    return out;
  }

  // total probability mass of compatible hand pairs (normalizer for range-level values)
  get pairMass() {
    if (this._mass === undefined) {
      const comp = this.compatible(0, this.p[1].weight);
      this._mass = this.p[0].weight.reduce((s, w, h) => s + w * comp[h], 0);
    }
    return this._mass;
  }

  // how much a best-responding opponent could win vs the average strategy, in % of the pot
  exploitability() {
    let br = 0;
    for (const p of [0, 1]) {
      const v = this.value(p, this.tree.root, this.p[1 - p].weight, p);
      br += this.p[p].weight.reduce((s, w, h) => s + w * v[h], 0) / this.pairMass;
    }
    return (100 * (br / 2)) / this.pot;
  }

  // reach vectors of both players at a node, following the average strategy down `path`
  reachAt(path) {
    const reach = [Float64Array.from(this.p[0].weight), Float64Array.from(this.p[1].weight)];
    let node = this.tree.root;
    for (const a of path) {
      const q = node.player, nA = node.actions.length, s = this.average(node);
      for (let h = 0; h < reach[q].length; h++) reach[q][h] *= s[h * nA + a];
      node = node.children[a];
    }
    return { node, reach };
  }

  // Everything the UI shows for one decision node: per hand (of the actor) the average strategy,
  // EV of each action, overall EV, equity vs the opponent's range here, and current regrets.
  inspect(path) {
    const { node, reach } = this.reachAt(path);
    if (node.type !== DECISION) return { node };
    const q = node.player, me = this.p[q], nA = node.actions.length;
    const comp = this.compatible(q, reach[1 - q]);
    const evA = node.children.map((c) => this.value(q, c, reach[1 - q]));
    const strategy = this.average(node), { regret } = this.data.get(node.id);
    const eq = this.equity(q, reach[1 - q]);
    const hands = [];
    for (let h = 0; h < me.n; h++) {
      if (reach[q][h] <= 1e-9 || comp[h] <= 0) continue;
      const ev = evA.map((v) => v[h] / comp[h] + this.pot / 2);
      const st = [...strategy.subarray(h * nA, h * nA + nA)];
      hands.push({
        combo: me.idx[h], reach: reach[q][h], strategy: st, ev,
        evTotal: st.reduce((s, x, a) => s + x * ev[a], 0), equity: eq[h],
        regret: [...regret.subarray(h * nA, h * nA + nA)],
      });
    }
    const weightSum = hands.reduce((s, x) => s + x.reach, 0);
    const freq = node.actions.map((_, a) => hands.reduce((s, x) => s + x.reach * x.strategy[a], 0) / (weightSum || 1));
    const actionEV = node.actions.map((_, a) => {
      const w = hands.reduce((s, x) => s + x.reach * x.strategy[a], 0);
      return w > 0 ? hands.reduce((s, x) => s + x.reach * x.strategy[a] * x.ev[a], 0) / w : null;
    });
    return { node, player: q, hands, freq, actionEV, actions: node.actions.map((x) => x.label) };
  }

  // showdown equity (ties count half) of each of p's hands vs a reach-weighted opponent range
  equity(p, oppReach) {
    const comp = this.compatible(p, oppReach);
    const fake = { contrib: [0, 0] };
    const potSave = this.pot; this.pot = 2; // payoff 1 per unit of reach
    const d = this.showdownValues(p, fake, oppReach);
    this.pot = potSave;
    return Float64Array.from(d, (x, h) => (comp[h] > 0 ? (x / comp[h] + 1) / 2 : 0));
  }

  solve({ iterations = 1000, target = 0.3, every = 10, onProgress } = {}) {
    const t0 = performance.now();
    while (this.t < iterations) {
      this.iterate(Math.min(every, iterations - this.t));
      const e = this.exploitability();
      this.history.push({ t: this.t, expl: e, ms: performance.now() - t0 });
      onProgress?.(this.history[this.history.length - 1]);
      if (e <= target) break;
    }
    return this.history[this.history.length - 1];
  }
}

export const comboFromIndex = (i) => COMBOS[i];
export { COMBO_INDEX };
