// Heads-up no-limit hold'em engine. Chips are integers with 1 big blind = 100.
// Seat `button` posts the small blind and acts first preflop; the big blind acts first after.
import { evaluate } from "./cards.js";

export const BB = 100, SB = 50;
export const STREETS = ["preflop", "flop", "turn", "river"];

export function shuffled(rng = Math.random) {
  const d = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// small deterministic RNG for tests and replays
export function mulberry32(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function newHand({ button = 0, stacks = [100 * BB, 100 * BB], deck = shuffled(), id = 0 } = {}) {
  const s = {
    id, button, deck, start: [...stacks], stacks: [...stacks], hole: [[deck[0], deck[2]], [deck[1], deck[3]]], board: [],
    street: 0, bet: [0, 0], contrib: [0, 0], toAct: button, lastRaise: BB, aggressor: -1, acted: [false, false],
    log: [], done: false, winner: null, result: null, raisesThisStreet: 0,
  };
  post(s, button, SB); post(s, 1 - button, BB);
  s.raisesThisStreet = 1; // the big blind counts as the first "bet"
  return s;
}
function post(s, seat, amt) { const a = Math.min(amt, s.stacks[seat]); s.stacks[seat] -= a; s.bet[seat] += a; s.contrib[seat] += a; }

export const pot = (s) => s.contrib[0] + s.contrib[1];
export const toCall = (s, seat = s.toAct) => Math.min(s.bet[1 - seat] - s.bet[seat], s.stacks[seat]);

export function legal(s) {
  const seat = s.toAct, owe = s.bet[1 - seat] - s.bet[seat];
  const maxTo = s.bet[seat] + s.stacks[seat];
  const oppAllIn = s.stacks[1 - seat] === 0;
  const minRaiseTo = Math.min(maxTo, s.bet[1 - seat] + Math.max(s.lastRaise, BB));
  return {
    seat, owe: Math.min(owe, s.stacks[seat]), canCheck: owe <= 0, canFold: owe > 0,
    canRaise: !oppAllIn && maxTo > s.bet[1 - seat], minRaiseTo, maxTo,
    potIfCall: pot(s) + Math.max(0, Math.min(owe, s.stacks[seat])),
  };
}

// act({type, to}) — type: fold | check | call | raise ("raise" also covers bets and all-ins; `to` = street total)
export function act(s, a) {
  if (s.done) throw new Error("hand is over");
  const seat = s.toAct, L = legal(s), opp = 1 - seat;
  let type = a.type, amount = 0;
  if (type === "fold") {
    if (!L.canFold) type = "check";
    else {
      s.log.push({ street: s.street, seat, type: "fold", to: s.bet[seat], pot: pot(s) });
      return finish(s, opp);
    }
  }
  if (type === "check" && !L.canCheck) throw new Error("cannot check facing a bet");
  if (type === "call") { if (L.canCheck) type = "check"; else { amount = L.owe; post(s, seat, amount); } }
  if (type === "raise") {
    if (!L.canRaise) { type = L.canCheck ? "check" : "call"; if (type === "call") { amount = L.owe; post(s, seat, amount); } }
    else {
      const to = Math.max(L.minRaiseTo, Math.min(L.maxTo, Math.round(a.to)));
      const raiseBy = to - s.bet[opp];
      if (raiseBy >= s.lastRaise) s.lastRaise = raiseBy;
      amount = to - s.bet[seat];
      post(s, seat, amount);
      s.aggressor = seat; s.raisesThisStreet++;
      s.acted[opp] = false;
    }
  }
  const isBet = type === "raise" && s.bet[opp] === 0 && s.street > 0;
  s.log.push({ street: s.street, seat, type: type === "raise" ? (isBet ? "bet" : "raise") : type, to: s.bet[seat], amount, pot: pot(s), allin: s.stacks[seat] === 0 });
  s.acted[seat] = true;
  // street over when both acted and bets match (or someone is all-in and the other has called)
  const matched = s.bet[0] === s.bet[1] || (s.stacks[seat] === 0 && s.bet[seat] <= s.bet[opp]) || (s.stacks[opp] === 0 && s.bet[seat] >= s.bet[opp]);
  if (s.acted[0] && s.acted[1] && matched) return nextStreet(s);
  s.toAct = opp;
  return s;
}

function nextStreet(s) {
  // refund any unmatched excess (an all-in for less)
  const d = s.bet[0] - s.bet[1];
  if (d > 0) { s.stacks[0] += d; s.contrib[0] -= d; s.bet[0] -= d; } else if (d < 0) { s.stacks[1] -= d; s.contrib[1] += d; s.bet[1] += d; }
  if (s.street === 3) return showdown(s);
  s.street++;
  s.board = s.deck.slice(4, 4 + [0, 3, 4, 5][s.street]);
  s.bet = [0, 0]; s.acted = [false, false]; s.lastRaise = BB; s.raisesThisStreet = 0;
  s.toAct = 1 - s.button; // big blind acts first postflop
  if (s.stacks[0] === 0 || s.stacks[1] === 0) return nextStreet(s); // run it out
  return s;
}

function showdown(s) {
  s.board = s.deck.slice(4, 9);
  const v = s.hole.map((h) => evaluate([...h, ...s.board]));
  s.showdown = true;
  return finish(s, v[0] > v[1] ? 0 : v[1] > v[0] ? 1 : -1, v);
}

function finish(s, winner, values) {
  s.done = true; s.winner = winner; s.values = values;
  const P = pot(s);
  const won = winner === -1 ? [P / 2, P / 2] : winner === 0 ? [P, 0] : [0, P];
  s.result = [won[0] - s.contrib[0], won[1] - s.contrib[1]]; // net chips for each seat
  s.stacks = [s.stacks[0] + won[0], s.stacks[1] + won[1]];
  return s;
}

// facing-a-street helpers for bots and stats
export function streetActions(s, street = s.street) { return s.log.filter((x) => x.street === street); }
export const fmtBB = (chips) => { const v = chips / BB; return (Math.abs(v - Math.round(v)) < 1e-9 ? v.toFixed(0) : v.toFixed(1)) + "bb"; };
