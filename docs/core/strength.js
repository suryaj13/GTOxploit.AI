// Hand strength used by bots, range reading and leak detection.
//  preflop: where a hand ranks among all 1326 combos by equity vs a random hand (0 = best, 1 = worst)
//  postflop: made-hand percentile among every combo that could be held on this board, plus a draw bonus
import { COMBOS, COMBO_INDEX, evaluate, gridLabel, rankOf, suitOf } from "./cards.js";
import { PREFLOP_EQUITY } from "./preflop-table.js";

// -- preflop -------------------------------------------------------------------------------------
const CLASS_COUNT = (l) => (l.length === 2 ? 6 : l[2] === "s" ? 4 : 12);
const order = Object.keys(PREFLOP_EQUITY).sort((a, b) => PREFLOP_EQUITY[b] - PREFLOP_EQUITY[a]);
export const PREFLOP_RANK = {}; // class → midpoint of its slice of the 1326 combos, 0..1
{ let acc = 0; for (const l of order) { const c = CLASS_COUNT(l); PREFLOP_RANK[l] = (acc + c / 2) / 1326; acc += c; } }
export const PREFLOP_ORDER = order;
export const comboIndex = (a, b) => COMBO_INDEX[a * 52 + b];
export const preflopRank = (hole) => PREFLOP_RANK[gridLabel(comboIndex(hole[0], hole[1]))];
export const classOf = (hole) => gridLabel(comboIndex(hole[0], hole[1]));
// "top X%" range as a set of classes
export function topRange(frac) { const out = new Set(); for (const l of order) if (PREFLOP_RANK[l] < frac) out.add(l); return out; }

// -- postflop ------------------------------------------------------------------------------------
const cache = new Map();
// Float32Array(1326): made-hand percentile of each combo on this board (NaN if it uses a board card)
export function madeTable(board) {
  const key = board.join(",");
  if (cache.has(key)) return cache.get(key);
  const dead = new Set(board), live = [], scores = [];
  for (let i = 0; i < COMBOS.length; i++) {
    const [a, b] = COMBOS[i];
    if (dead.has(a) || dead.has(b)) continue;
    live.push(i); scores.push(evaluate([a, b, ...board]));
  }
  const idx = live.map((_, k) => k).sort((x, y) => scores[x] - scores[y]);
  const out = new Float32Array(COMBOS.length).fill(NaN);
  let k = 0;
  while (k < idx.length) { // ties share the average rank
    let j = k; while (j + 1 < idx.length && scores[idx[j + 1]] === scores[idx[k]]) j++;
    const pct = ((k + j) / 2 + 0.5) / idx.length;
    for (let t = k; t <= j; t++) out[live[idx[t]]] = pct;
    k = j + 1;
  }
  if (cache.size > 64) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

// draws that use at least one hole card: flush draw, open-ended / gutshot straight draw
export function draws(hole, board) {
  if (board.length >= 5) return { fd: false, oesd: false, gut: false };
  const cards = [...hole, ...board];
  const suitN = [0, 0, 0, 0];
  for (const c of cards) suitN[suitOf(c)]++;
  const fd = hole.some((c) => suitN[suitOf(c)] === 4);
  let mask = 0, boardMask = 0;
  for (const c of cards) mask |= 1 << rankOf(c);
  for (const c of board) boardMask |= 1 << rankOf(c);
  const ext = (m) => (m << 1) | ((m >> 12) & 1); // ace low
  const m = ext(mask), bm = ext(boardMask);
  let oesd = false, gut = false;
  for (let lo = 0; lo <= 9; lo++) {
    const w = (m >> lo) & 0b11111, bw = (bm >> lo) & 0b11111;
    const n = popcount(w);
    if (n === 5) return { fd, oesd: false, gut: false, made: true };
    if (n === 4 && popcount(bw) < 4) {
      if (w === 0b01111 || w === 0b11110) { if (lo > 0 && lo < 9) oesd = true; else gut = true; } else gut = true;
    }
  }
  return { fd, oesd, gut: gut && !oesd };
}
const popcount = (x) => { let n = 0; while (x) { n += x & 1; x >>= 1; } return n; };

// one number per hand: made strength, with outs counted on flop/turn
export function strength(hole, board) {
  if (!board.length) return { made: 1 - preflopRank(hole), draw: 0, eff: 1 - preflopRank(hole) };
  const made = madeTable(board)[comboIndex(hole[0], hole[1])];
  const d = draws(hole, board), turn = board.length === 4;
  let draw = 0;
  if (d.fd) draw += turn ? 0.19 : 0.35;
  if (d.oesd) draw += turn ? 0.17 : 0.31;
  else if (d.gut) draw += turn ? 0.09 : 0.16;
  draw = Math.min(draw, turn ? 0.33 : 0.54);
  return { made, draw, eff: made + (1 - made) * draw, ...d };
}

export function bucket(st) { // for leak reports and the strategy profile
  if (st.made >= 0.85) return "strong";
  if (st.made >= 0.6) return "medium";
  if (st.draw >= 0.15) return "draw";
  return "air";
}
export const BUCKETS = ["strong", "medium", "draw", "air"];
