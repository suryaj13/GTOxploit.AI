// Cards are ints 0..51 = rank * 4 + suit (rank 0 = deuce .. 12 = ace; suits c d h s).
// A combo (two hole cards) is indexed 0..1325 over pairs a < b.

export const RANKS = "23456789TJQKA";
export const SUITS = "cdhs";
export const SUIT_GLYPH = { c: "♣", d: "♦", h: "♥", s: "♠" };

export const card = (str) => {
  const r = RANKS.indexOf(str[0].toUpperCase()), s = SUITS.indexOf(str[1].toLowerCase());
  if (r < 0 || s < 0 || str.length !== 2) throw new Error(`bad card '${str}'`);
  return r * 4 + s;
};
export const cardStr = (c) => RANKS[c >> 2] + SUITS[c & 3];
export const rankOf = (c) => c >> 2;
export const suitOf = (c) => c & 3;

export function parseBoard(text) {
  const t = text.replace(/[\s,]/g, "");
  if (t.length % 2) throw new Error(`can't read board '${text}'`);
  const cards = [];
  for (let i = 0; i < t.length; i += 2) cards.push(card(t.slice(i, i + 2)));
  if (new Set(cards).size !== cards.length) throw new Error("board has a duplicate card");
  return cards;
}

// -- combos -------------------------------------------------------------------------------------
export const COMBOS = [];
export const COMBO_INDEX = new Int16Array(52 * 52).fill(-1);
for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) {
  COMBO_INDEX[a * 52 + b] = COMBO_INDEX[b * 52 + a] = COMBOS.length;
  COMBOS.push([a, b]);
}
export const comboStr = (i) => { const [a, b] = COMBOS[i]; return cardStr(b) + cardStr(a); };

// 13x13 grid label for a combo: "AKs", "AKo", "QQ" (higher rank first)
export function gridLabel(i) {
  const [a, b] = COMBOS[i];
  const ra = rankOf(a), rb = rankOf(b), hi = Math.max(ra, rb), lo = Math.min(ra, rb);
  if (hi === lo) return RANKS[hi] + RANKS[lo];
  return RANKS[hi] + RANKS[lo] + (suitOf(a) === suitOf(b) ? "s" : "o");
}
// grid row/col like PioSolver: row = first rank (A at top), suited above the diagonal
export function gridCell(label) {
  const hi = 12 - RANKS.indexOf(label[0]), lo = 12 - RANKS.indexOf(label[1]);
  if (label.length === 2) return [hi, hi];
  return label[2] === "s" ? [hi, lo] : [lo, hi];
}

// -- 7-card evaluation ---------------------------------------------------------------------------
function straightHigh(mask) {
  const bits = (mask << 1) | ((mask >> 12) & 1); // ace also plays low
  for (let hi = 12; hi >= 3; hi--) if (((bits >> (hi - 3)) & 0b11111) === 0b11111) return hi;
  return -1;
}
const pack = (cat, k) => (((((cat * 16 + (k[0] | 0)) * 16 + (k[1] | 0)) * 16 + (k[2] | 0)) * 16 + (k[3] | 0)) * 16 + (k[4] | 0));

// Bigger is better; comparable across any 5-7 card hands.
export function evaluate(cards) {
  const counts = new Int8Array(13), suitMask = [0, 0, 0, 0], suitCount = [0, 0, 0, 0];
  let rankMask = 0;
  for (const c of cards) { const r = c >> 2, s = c & 3; counts[r]++; suitMask[s] |= 1 << r; suitCount[s]++; rankMask |= 1 << r; }
  for (let s = 0; s < 4; s++) if (suitCount[s] >= 5) { const hi = straightHigh(suitMask[s]); if (hi >= 0) return pack(8, [hi]); }
  let quad = -1, trips = [], pairs = [], singles = [];
  for (let r = 12; r >= 0; r--) {
    if (counts[r] === 4) quad = r; else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r); else if (counts[r] === 1) singles.push(r);
  }
  if (quad >= 0) { let k = -1; for (let r = 12; r >= 0; r--) if (counts[r] && r !== quad) { k = r; break; } return pack(7, [quad, k]); }
  if (trips.length && (trips.length > 1 || pairs.length)) return pack(6, [trips[0], Math.max(trips[1] ?? -1, pairs[0] ?? -1)]);
  for (let s = 0; s < 4; s++) if (suitCount[s] >= 5) {
    const ks = []; for (let r = 12; r >= 0 && ks.length < 5; r--) if (suitMask[s] >> r & 1) ks.push(r);
    return pack(5, ks);
  }
  const hi = straightHigh(rankMask);
  if (hi >= 0) return pack(4, [hi]);
  if (trips.length) return pack(3, [trips[0], ...singles.slice(0, 2)]);
  if (pairs.length >= 2) {
    const rest = []; for (let r = 12; r >= 0; r--) if (counts[r] && r !== pairs[0] && r !== pairs[1]) { rest.push(r); break; }
    return pack(2, [pairs[0], pairs[1], rest[0]]);
  }
  if (pairs.length) return pack(1, [pairs[0], ...singles.slice(0, 3)]);
  return pack(0, singles.slice(0, 5));
}

export const CATEGORIES = ["high card", "pair", "two pair", "trips", "straight", "flush", "full house", "quads", "straight flush"];
export const categoryOf = (score) => CATEGORIES[Math.floor(score / 16 ** 5)];
