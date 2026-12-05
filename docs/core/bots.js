// Opponent archetypes as explicit probabilistic policies.
// policy() returns a probability for every candidate action, so the same function both plays
// hands and reads ranges (Bayes: P(hand | actions) ∝ prior × Π P(action | hand)).
import { BB, legal, pot } from "./holdem.js";
import { preflopRank, strength } from "./strength.js";

export const ARCHETYPES = {
  nit: {
    name: "Nit", tag: "tight-passive", color: "#4c8dff", blurb: "plays few hands, folds to pressure, bets means strength",
    open: 0.32, limp: 0, iso: 0.05, defend: 0.30, threebet: 0.04, cont3b: 0.40, fourbet: 0.025, jamCall: 0.03,
    value: 0.80, bluff: 0.03, cbet: 0.35, call: 0.66, sens: 0.30, raise: 0.94, raiseBluff: 0, size: [0.5],
    exploit: ["steal and barrel relentlessly: they fold too much", "fold to their raises: they're never bluffing", "don't pay off big river bets"],
  },
  station: {
    name: "Calling Station", tag: "loose-passive", color: "#3fb950", blurb: "calls everything, rarely raises, almost never bluffs",
    open: 0.25, limp: 0.85, iso: 0.04, defend: 0.85, threebet: 0.04, cont3b: 0.85, fourbet: 0.02, jamCall: 0.12,
    value: 0.82, bluff: 0.02, cbet: 0.25, call: 0.30, sens: 0.02, raise: 0.96, raiseBluff: 0, size: [0.33],
    exploit: ["stop bluffing: they call", "value bet thinner and bigger", "respect their rare raises"],
  },
  tag: {
    name: "TAG Reg", tag: "tight-aggressive", color: "#f2a33a", blurb: "solid, selective, aggressive with good hands",
    open: 0.62, limp: 0, iso: 0.20, defend: 0.55, threebet: 0.12, cont3b: 0.55, fourbet: 0.06, jamCall: 0.05,
    value: 0.66, bluff: 0.22, cbet: 0.65, call: 0.55, sens: 0.22, raise: 0.88, raiseBluff: 0.04, size: [0.5, 0.75],
    exploit: ["float more in position: c-bets often give up on the turn", "3-bet light vs their wide opens", "fold medium hands to turn + river barrels"],
  },
  maniac: {
    name: "Maniac", tag: "loose-aggressive", color: "#e5397a", blurb: "raises everything, bluffs constantly, hates folding",
    open: 0.95, limp: 0, iso: 0.45, defend: 0.80, threebet: 0.32, cont3b: 0.75, fourbet: 0.16, jamCall: 0.22,
    value: 0.50, bluff: 0.55, cbet: 0.85, call: 0.42, sens: 0.08, raise: 0.76, raiseBluff: 0.15, size: [1.0, 1.25],
    exploit: ["call down lighter: half their bets are air", "let them bluff: check strong hands", "don't bluff: they call and re-bluff"],
  },
  balanced: {
    name: "Balanced", tag: "solver-style", color: "#a46bff", blurb: "mixes value and bluffs at sound ratios, defends to pot odds",
    open: 0.80, limp: 0, iso: 0.25, defend: 0.66, threebet: 0.14, cont3b: 0.60, fourbet: 0.07, jamCall: 0.06,
    value: 0.64, bluff: "ratio", cbet: 0.6, call: "mdf", sens: 0, raise: 0.9, raiseBluff: 0.05, size: [0.33, 0.75],
    exploit: ["no big leaks: play solid and look for small edges"],
  },
};

const sig = (x, w = 0.035) => 1 / (1 + Math.exp(-x / w));

// candidate actions with concrete sizes
export function candidates(s, prof) {
  const L = legal(s), P = pot(s), out = [];
  if (L.canFold) out.push({ type: "fold", label: "fold" });
  out.push(L.canCheck ? { type: "check", label: "check" } : { type: "call", label: "call" });
  if (L.canRaise) {
    if (s.street === 0) {
      const facing = s.bet[1 - s.toAct];
      const to = facing <= BB ? 2.5 * BB : facing <= 3 * BB ? 3.5 * facing : facing <= 12 * BB ? 2.3 * facing : L.maxTo;
      out.push({ type: "raise", to: Math.min(L.maxTo, Math.round(to)), label: "raise" });
    } else {
      const owe = L.owe;
      const sizes = prof?.size ?? [0.33, 0.75];
      if (owe <= 0) for (const f of sizes) out.push({ type: "raise", to: Math.min(L.maxTo, Math.round(f * P)), label: `bet ${Math.round(f * 100)}%` });
      else out.push({ type: "raise", to: Math.min(L.maxTo, Math.round(s.bet[1 - s.toAct] * 3 + 0)), label: "raise" });
    }
    for (const c of out) if (c.type === "raise" && c.to >= L.maxTo) { c.to = L.maxTo; c.label = "all-in"; }
  }
  // dedupe identical sizes
  const seen = new Set();
  return out.filter((c) => { const k = c.type + (c.to ?? ""); if (seen.has(k)) return false; seen.add(k); return true; });
}

// probability of each candidate for a given hand
export function policy(s, hole, prof, cands = candidates(s, prof)) {
  const L = legal(s), P = pot(s);
  const pr = new Array(cands.length).fill(0);
  const iFold = cands.findIndex((c) => c.type === "fold"), iPass = cands.findIndex((c) => c.type === "check" || c.type === "call");
  const raises = cands.map((c, i) => (c.type === "raise" ? i : -1)).filter((i) => i >= 0);
  const putRaise = (p) => { if (!raises.length) { pr[iPass] += p; return; } raises.forEach((i) => (pr[i] += p / raises.length)); };

  if (s.street === 0) {
    const r = preflopRank(hole); // 0 best .. 1 worst
    const facing = s.bet[1 - s.toAct], seat = s.toAct, isSB = seat === s.button;
    const raisesSoFar = s.log.filter((x) => x.street === 0 && x.type === "raise").length;
    let pRaise = 0, pCall = 0;
    if (isSB && raisesSoFar === 0) { // first in
      pRaise = sig(prof.open - r);
      pCall = (1 - pRaise) * (prof.limp ? sig(prof.limp - r) : 0);
    } else if (!isSB && raisesSoFar === 0) { // BB vs limp
      pRaise = sig(prof.iso - r); pCall = 1 - pRaise;
    } else if (!isSB && raisesSoFar === 1) { // BB vs open
      pRaise = sig(prof.threebet - r); pCall = (1 - pRaise) * sig(prof.defend - r);
    } else if (facing >= s.bet[seat] + s.stacks[seat]) { // facing all-in
      pCall = sig(prof.jamCall - r, 0.02);
    } else if (raisesSoFar === 2) { // facing a 3-bet
      pRaise = sig(prof.fourbet - r, 0.02); pCall = (1 - pRaise) * sig(prof.open * prof.cont3b - r);
    } else { // facing a 4-bet+
      pRaise = sig(prof.fourbet * 0.6 - r, 0.02); pCall = (1 - pRaise) * sig(prof.fourbet * 1.2 - r, 0.02);
    }
    putRaise(pRaise);
    pr[iPass] += pCall;
    if (iFold >= 0) pr[iFold] += Math.max(0, 1 - pRaise - pCall); else pr[iPass] += Math.max(0, 1 - pRaise - pCall);
    return norm(pr);
  }

  const st = strength(hole, s.board), e = st.eff;
  const wasAggressor = s.aggressor === s.toAct || lastStreetAggressor(s) === s.toAct;
  if (L.canCheck) {
    let pBet = sig(e - prof.value);
    const bluff = prof.bluff === "ratio" ? 0.3 : prof.bluff;
    const air = e < 0.45 ? bluff * (wasAggressor ? 1 + prof.cbet : 0.6) : 0;
    pBet = Math.min(1, pBet + (1 - pBet) * Math.min(0.9, air));
    putRaise(pBet); pr[iPass] += 1 - pBet;
    return norm(pr);
  }
  // facing a bet
  const b = L.owe / Math.max(1, P - L.owe); // bet as a fraction of the pot before it
  const thr = prof.call === "mdf" ? Math.max(0.12, Math.min(0.8, b / (1 + b) - 0.06 + 0.12 * (s.street === 3))) : prof.call + prof.sens * (b - 0.6) + 0.08 * (s.street === 3) - 0.06;
  let pRaise = sig(e - prof.raise) + (e < 0.35 ? prof.raiseBluff : 0);
  pRaise = Math.min(0.95, pRaise);
  const pCall = (1 - pRaise) * sig(e - thr);
  putRaise(pRaise); pr[iPass] += pCall; if (iFold >= 0) pr[iFold] += Math.max(0, 1 - pRaise - pCall);
  return norm(pr);
}
function lastStreetAggressor(s) { const prev = s.log.filter((x) => x.street === s.street - 1 && (x.type === "raise" || x.type === "bet")); return prev.length ? prev[prev.length - 1].seat : -1; }
const norm = (p) => { const t = p.reduce((a, b) => a + b, 0) || 1; return p.map((x) => x / t); };

export function botAct(s, prof, rng = Math.random) {
  const hole = s.hole[s.toAct], c = candidates(s, prof), p = policy(s, hole, prof, c);
  let x = rng(), i = 0;
  for (; i < p.length - 1; i++) { x -= p[i]; if (x <= 0) break; }
  return { ...c[i], probs: p, cands: c };
}
