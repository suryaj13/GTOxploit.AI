// Range reading and decision grading.
// Because every opponent is an explicit policy, its range at any point is exact Bayes:
//   P(combo | actions) ∝ Π P(action | combo, state)   (card removal applied)
import { COMBOS, evaluate } from "./cards.js";
import { act, legal, newHand, pot } from "./holdem.js";
import { candidates, policy } from "./bots.js";
import { mulberry32 } from "./holdem.js";

// Replay a stored hand; calls visit(stateBefore, logEntry, index) before each action.
export function replay(rec, visit) {
  const deck = [...rec.deck];
  const used = new Set(deck);
  for (let c = 0; c < 52; c++) if (!used.has(c)) deck.push(c);
  const s = newHand({ button: rec.button, deck, stacks: rec.start });
  rec.log.forEach((e, i) => {
    visit?.(clone(s), e, i);
    act(s, toAction(e));
  });
  return s;
}
export const toAction = (e) => (e.type === "bet" || e.type === "raise" ? { type: "raise", to: e.to } : { type: e.type });
export const clone = (s) => ({ ...s, stacks: [...s.stacks], bet: [...s.bet], contrib: [...s.contrib], board: [...s.board], hole: s.hole.map((h) => [...h]), log: [...s.log], acted: [...s.acted] });

// index of the candidate that matches an observed action
export function matchCandidate(cands, e) {
  if (e.type === "fold") return cands.findIndex((c) => c.type === "fold");
  if (e.type === "check" || e.type === "call") return cands.findIndex((c) => c.type === "check" || c.type === "call");
  let best = -1, d = Infinity;
  cands.forEach((c, i) => { if (c.type === "raise" && Math.abs(c.to - e.to) < d) { d = Math.abs(c.to - e.to); best = i; } });
  return best;
}

// posterior weights over all 1326 combos for `seat`, given everything it did before `upTo` (log index)
export function posterior(rec, seat, prof, upTo = rec.log.length, known = []) {
  const w = new Float64Array(COMBOS.length).fill(1);
  const dead = new Set(known);
  for (let i = 0; i < COMBOS.length; i++) { const [a, b] = COMBOS[i]; if (dead.has(a) || dead.has(b)) w[i] = 0; }
  replay({ ...rec, log: rec.log.slice(0, upTo) }, (s, e) => {
    if (e.seat !== seat) return;
    const board = new Set(s.board);
    const cands = candidates(s, prof), k = matchCandidate(cands, e);
    if (k < 0) return;
    for (let i = 0; i < COMBOS.length; i++) {
      if (!w[i]) continue;
      const [a, b] = COMBOS[i];
      if (board.has(a) || board.has(b)) { w[i] = 0; continue; }
      w[i] *= Math.max(1e-6, policy(s, [a, b], prof, cands)[k]);
    }
  });
  return w;
}

// hero equity vs a weighted range on a 3-5 card board (exact on turn/river, sampled on the flop)
export function equityVsRange(hole, board, weights, samples = 160) {
  const dead = new Set([...hole, ...board]);
  const live = [];
  for (let i = 0; i < COMBOS.length; i++) { const [a, b] = COMBOS[i]; if (weights[i] > 0 && !dead.has(a) && !dead.has(b)) live.push(i); }
  if (!live.length) return { eq: 0, n: 0 };
  const rest = [...Array(52).keys()].filter((c) => !dead.has(c));
  const runouts = [];
  if (board.length === 5) runouts.push([]);
  else if (board.length === 4) for (const c of rest) runouts.push([c]);
  else if (board.length === 3) { const rng = mulberry32(board[0] * 131 + board[1] * 7 + board[2]); for (let t = 0; t < samples; t++) { const i = Math.floor(rng() * rest.length); let j; do j = Math.floor(rng() * rest.length); while (j === i); runouts.push([rest[i], rest[j]]); } }
  else { const rng = mulberry32(hole[0] * 53 + hole[1]); for (let t = 0; t < samples; t++) { const r = []; while (r.length < 5) { const c = rest[Math.floor(rng() * rest.length)]; if (!r.includes(c)) r.push(c); } runouts.push(r); } }
  let num = 0, den = 0;
  for (const ro of runouts) {
    const full = [...board, ...ro], fs = new Set(ro), hv = evaluate([...hole, ...full]);
    for (const i of live) {
      const [a, b] = COMBOS[i]; if (fs.has(a) || fs.has(b)) continue;
      const v = evaluate([a, b, ...full]), wi = weights[i];
      num += wi * (hv > v ? 1 : hv === v ? 0.5 : 0); den += wi;
    }
  }
  return { eq: den ? num / den : 0, n: live.length };
}

// Grade every hero decision in a hand against the villain's exact (Bayesian) range.
// EVs are single-street estimates: future betting is ignored, so they're exact only on the river.
export function grade(rec, prof) {
  const hero = rec.heroSeat, vil = 1 - hero, out = [];
  replay(rec, (s, e, i) => {
    if (e.seat !== hero) return;
    const hole = rec.hole[hero];
    const range = posterior(rec, vil, prof, i, [...hole, ...s.board]);
    const L = legal(s), P = pot(s);
    const { eq } = s.street === 0 ? { eq: null } : equityVsRange(hole, s.board, range);
    const d = { i, street: s.street, action: e.type, to: e.to, pot: P, owe: L.owe, eq, range };
    if (s.street > 0 && L.owe > 0) { // call / fold / raise decision
      d.need = L.owe / (P + L.owe);
      d.evCall = eq * (P + L.owe) - L.owe;
      d.evFold = 0;
      d.kind = "facing";
      if (e.type === "fold" && d.evCall > 0.06 * P) d.mistake = { type: "overfold", cost: d.evCall };
      if (e.type === "call" && d.evCall < -0.06 * P) d.mistake = { type: "overcall", cost: -d.evCall };
    } else if (s.street > 0) { // check / bet decision
      d.kind = "open";
      const size = e.type === "bet" ? e.to : Math.round(0.66 * P);
      const r = responseTo(s, size, range, prof, hole);
      d.betSize = size; d.vsBet = r;
      d.evBet = r.fold * P + r.call * (r.eqCalled * (P + 2 * size) - size) + r.raise * -size;
      d.evCheck = eq * P;
      const gap = d.evBet - d.evCheck;
      if (e.type === "check" && gap > 0.1 * P) d.mistake = { type: eq > 0.6 ? "missed value" : "missed bluff", cost: gap };
      if (e.type === "bet" && gap < -0.1 * P) d.mistake = { type: eq > 0.5 ? "thin value into a better range" : "bluff that doesn't work", cost: -gap };
    }
    out.push(d);
  });
  return out;
}

// how the villain range responds to a hero bet of `to` (street total): fold / call / raise and equity when called
export function responseTo(s, to, range, prof, hole) {
  const t = clone(s);
  act(t, { type: "raise", to });
  if (t.done || t.street !== s.street) return { fold: 0, call: 1, raise: 0, eqCalled: 0.5 };
  const cands = candidates(t, prof);
  let f = 0, c = 0, r = 0;
  const callW = new Float64Array(COMBOS.length);
  const dead = new Set([...hole, ...t.board]);
  for (let i = 0; i < COMBOS.length; i++) {
    if (!range[i]) continue;
    const [a, b] = COMBOS[i]; if (dead.has(a) || dead.has(b)) continue;
    const p = policy(t, [a, b], prof, cands);
    cands.forEach((cd, k) => { const x = range[i] * p[k]; if (cd.type === "fold") f += x; else if (cd.type === "call" || cd.type === "check") { c += x; callW[i] += x; } else r += x; });
  }
  const tot = f + c + r || 1;
  const eqCalled = c > 0 ? equityVsRange(hole, t.board, callW, 80).eq : 0;
  return { fold: f / tot, call: c / tot, raise: r / tot, eqCalled };
}
