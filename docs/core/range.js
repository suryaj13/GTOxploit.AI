// Range notation -> weight per combo (Float32Array(1326)).
// Supports: AA  AKs  AKo  AK  TT+  A2s+  KTo+  T9s-T6s  99-55  AsKs (exact combo)  and :weight
//   e.g.  "AA,KK:0.5,AKs,AQo+,T9s-T6s,22+"

import { COMBOS, COMBO_INDEX, RANKS, card, rankOf, suitOf } from "./cards.js";

const R = (ch) => {
  const r = RANKS.indexOf(ch.toUpperCase());
  if (r < 0) throw new Error(`bad rank '${ch}'`);
  return r;
};

function combosFor(hi, lo, kind) {
  // kind: "s" suited, "o" offsuit, "" both (or pair)
  const out = [];
  for (let s1 = 0; s1 < 4; s1++) for (let s2 = 0; s2 < 4; s2++) {
    const a = hi * 4 + s1, b = lo * 4 + s2;
    if (a === b) continue;
    if (hi === lo && s1 >= s2) continue;
    if (kind === "s" && s1 !== s2) continue;
    if (kind === "o" && s1 === s2) continue;
    out.push(COMBO_INDEX[a * 52 + b]);
  }
  return out;
}

function expandToken(tok) {
  // exact combo like AsKd
  if (/^[2-9TJQKA][cdhs][2-9TJQKA][cdhs]$/i.test(tok)) {
    const a = card(tok.slice(0, 2)), b = card(tok.slice(2));
    if (a === b) throw new Error(`bad combo '${tok}'`);
    return [COMBO_INDEX[a * 52 + b]];
  }
  const dash = tok.split("-");
  if (dash.length === 2) {
    const [x, y] = dash.map((t) => t.trim());
    const xs = parseHand(x), ys = parseHand(y);
    if (xs.pair && ys.pair) {
      const out = [];
      for (let r = Math.min(xs.hi, ys.hi); r <= Math.max(xs.hi, ys.hi); r++) out.push(...combosFor(r, r, ""));
      return out;
    }
    if (xs.hi !== ys.hi || xs.kind !== ys.kind) throw new Error(`can't read range '${tok}'`);
    const out = [];
    for (let r = Math.min(xs.lo, ys.lo); r <= Math.max(xs.lo, ys.lo); r++) out.push(...combosFor(xs.hi, r, xs.kind));
    return out;
  }
  const plus = tok.endsWith("+");
  const h = parseHand(plus ? tok.slice(0, -1) : tok);
  if (!plus) return combosFor(h.hi, h.lo, h.kind);
  const out = [];
  if (h.pair) for (let r = h.hi; r <= 12; r++) out.push(...combosFor(r, r, ""));
  else for (let r = h.lo; r < h.hi; r++) out.push(...combosFor(h.hi, r, h.kind));
  return out;
}

function parseHand(t) {
  if (t.length < 2 || t.length > 3) throw new Error(`can't read hand '${t}'`);
  let hi = R(t[0]), lo = R(t[1]);
  const kind = (t[2] || "").toLowerCase();
  if (kind && kind !== "s" && kind !== "o") throw new Error(`can't read hand '${t}'`);
  if (lo > hi) [hi, lo] = [lo, hi];
  return { hi, lo, kind, pair: hi === lo };
}

export function parseRange(text) {
  const w = new Float32Array(COMBOS.length);
  for (const raw of text.split(/[,\s]+/).filter(Boolean)) {
    const [tok, wt] = raw.split(":");
    const weight = wt === undefined ? 1 : Number(wt);
    if (!(weight >= 0 && weight <= 1)) throw new Error(`bad weight in '${raw}'`);
    for (const i of expandToken(tok)) w[i] = weight;
  }
  return w;
}

// Combos of a range that don't collide with the board: { idx: Int16Array, weight: Float32Array }
export function liveCombos(weights, board) {
  const dead = new Set(board);
  const idx = [], wt = [];
  for (let i = 0; i < COMBOS.length; i++) {
    if (weights[i] <= 0) continue;
    const [a, b] = COMBOS[i];
    if (dead.has(a) || dead.has(b)) continue;
    idx.push(i); wt.push(weights[i]);
  }
  return { idx: Int16Array.from(idx), weight: Float32Array.from(wt) };
}

export const countCombos = (weights) => weights.reduce((s, x) => s + (x > 0 ? 1 : 0), 0);
export { rankOf, suitOf };
