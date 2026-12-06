// Parse a typed heads-up hand into the app's record format.
//
//   hero BTN AhKd, 100bb
//   pre: raise 2.5, call
//   flop Ks7d2c: check, bet 2, call
//   turn 4h: check, bet 5.5, raise 16, call
//   river 9s: bet 25
//
// Actions are listed in order; who acts is implied by the rules (button first preflop, big blind
// first after). Sizes are in big blinds: "bet 2" bets 2bb, "raise 16" raises TO 16bb this street.
// Words: fold, check, call, bet X, raise X, allin / shove / jam, limp (= call preflop).
import { card } from "./cards.js";
import { BB, act, legal, newHand } from "./holdem.js";

const STREET_RE = /^(pre(?:flop)?|flop|turn|river)\b\s*([^:]*):?\s*(.*)$/i;
const CARD_RE = /([2-9tjqka])([cdhs])/gi;

export function parseCards(text) {
  const out = []; let m;
  CARD_RE.lastIndex = 0;
  while ((m = CARD_RE.exec(text))) out.push(card(m[1].toUpperCase() + m[2].toLowerCase()));
  return out;
}

export function parseHand(text, { villain = "tag", rng = Math.random } = {}) {
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  let heroPos = null, hole = null, stack = 100;
  const streets = [];
  for (const line of lines) {
    const sm = line.match(STREET_RE);
    if (sm) {
      const name = sm[1].toLowerCase().startsWith("pre") ? 0 : { flop: 1, turn: 2, river: 3 }[sm[1].toLowerCase()];
      streets.push({ street: name, cards: parseCards(sm[2]), actions: sm[3] });
      continue;
    }
    const hm = line.match(/hero|me|i\b/i);
    if (hm || !heroPos) {
      const pos = line.match(/\b(btn|button|sb|bb|big blind|small blind)\b/i);
      if (pos) heroPos = /^(btn|button|sb|small blind)$/i.test(pos[1]) ? "BTN" : "BB";
      const cs = parseCards(line.replace(/\b(btn|button|sb|bb)\b/gi, ""));
      if (cs.length >= 2) hole = cs.slice(0, 2);
      const st = line.match(/(\d+(?:\.\d+)?)\s*bb/i);
      if (st) stack = +st[1];
    }
  }
  if (!heroPos) throw new Error('say where you are: "hero BTN AhKd" or "hero BB 7c7d"');
  if (!hole) throw new Error('give your two cards, e.g. "hero BTN AhKd"');
  const heroSeat = 0, button = heroPos === "BTN" ? 0 : 1;

  // board, in street order
  const board = [];
  for (const s of streets) board.push(...s.cards);
  const need = [0, 3, 4, 5];
  for (const s of streets) if (s.street > 0 && board.length < need[s.street]) throw new Error(`the ${["", "flop", "turn", "river"][s.street]} needs its cards, e.g. "flop Ks7d2c:"`);
  const used = new Set([...hole, ...board]);
  if (used.size !== hole.length + board.length) throw new Error("a card appears twice");
  // villain's cards are unknown: fill with random unused cards (grading never looks at them)
  const pool = [...Array(52).keys()].filter((c) => !used.has(c));
  const pick = () => pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const vil = [pick(), pick()];
  const deck = new Array(9);
  deck[heroSeat] = hole[0]; deck[heroSeat + 2] = hole[1]; deck[1 - heroSeat] = vil[0]; deck[3 - heroSeat] = vil[1];
  for (let i = 0; i < 5; i++) deck[4 + i] = board[i] ?? pick();
  const rest = [...Array(52).keys()].filter((c) => !deck.includes(c));

  const s = newHand({ button, stacks: [stack * BB, stack * BB], deck: [...deck, ...rest] });
  const steps = [];
  for (const st of streets) {
    if (s.done) break;
    if (s.street !== st.street) throw new Error(`expected ${["preflop", "flop", "turn", "river"][s.street]} actions before the ${["preflop", "flop", "turn", "river"][st.street]}`);
    const toks = st.actions.split(/,|\bthen\b/).map((t) => t.trim()).filter(Boolean);
    for (const t of toks) {
      if (s.done) throw new Error(`"${t}": the hand was already over`);
      if (s.street !== st.street) throw new Error(`"${t}": the ${["preflop", "flop", "turn", "river"][st.street]} betting was already closed`);
      const a = parseAction(t, s);
      if (t.includes("?")) { steps.push({ pending: true, street: s.street }); break; }
      act(s, a);
    }
  }
  const pending = !s.done && s.toAct === heroSeat;
  return {
    rec: { id: Date.now(), ts: Date.now(), villain, heroSeat, button, start: [stack * BB, stack * BB], deck: deck.slice(0, 9), hole: s.hole,
      log: s.log.map(({ street, seat, type, to }) => ({ street, seat, type, to })), result: s.result ?? [0, 0], showdown: !!s.showdown, typed: true },
    state: s, pending, waitingOn: !s.done && !pending ? "villain" : null,
  };
}

function parseAction(t, s) {
  const w = t.toLowerCase().replace(/^(hero|villain|me|him|i|v)\s+/, "");
  const L = legal(s);
  const num = w.match(/(\d+(?:\.\d+)?)/);
  if (/\?/.test(w)) return null;
  if (/^(fold|folds|f)\b/.test(w)) return { type: "fold" };
  if (/^(check|checks|x|k)\b/.test(w)) { if (!L.canCheck) throw new Error(`"${t}": can't check facing a bet`); return { type: "check" }; }
  if (/^(call|calls|c|limp|limps|complete)\b/.test(w)) { if (L.canCheck) return { type: "check" }; return { type: "call" }; }
  if (/^(all.?in|shove|shoves|jam|jams)/.test(w)) return { type: "raise", to: L.maxTo };
  if (/^(bet|bets|b|raise|raises|r|3bet|3-bet|4bet|4-bet|open|opens)\b/.test(w)) {
    if (!num) throw new Error(`"${t}": how much? e.g. "bet 2" or "raise 16"`);
    let to = Math.round(+num[1] * BB);
    if (/^(bet|bets|b)\b/.test(w)) to = s.bet[s.toAct] + to; // a bet of X on top of nothing
    if (!L.canRaise) throw new Error(`"${t}": no raise possible here`);
    return { type: "raise", to };
  }
  throw new Error(`didn't understand "${t}"`);
}

export const EXAMPLE = `hero BB Qh Jh, 100bb
pre: raise 2.5, call
flop Qs 8d 4c: check, bet 1.6, call
turn 2h: check, bet 3.5, call
river 8s: check, bet 12, ?`;
