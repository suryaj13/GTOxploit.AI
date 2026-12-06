// shared UI helpers + local storage of hands
import { RANKS, SUIT_GLYPH, cardStr } from "../core/cards.js";

export const $ = (id) => document.getElementById(id);
export const LABELS = Array.from({ length: 13 }, (_, r) => Array.from({ length: 13 }, (_, c) => {
  const hi = RANKS[12 - Math.min(r, c)], lo = RANKS[12 - Math.max(r, c)];
  return r === c ? hi + lo : hi + lo + (c > r ? "s" : "o");
}));
const red = (s) => s === "h" || s === "d";
export const cardHTML = (c, cls = "") => {
  if (c == null) return `<div class="pc back ${cls}"></div>`;
  const s = cardStr(c);
  return `<div class="pc ${red(s[1]) ? "r" : ""} ${cls}">${s[0] === "T" ? "10" : s[0]}<span>${SUIT_GLYPH[s[1]]}</span></div>`;
};
export const cardsInline = (cards) => cards.map((c) => { const s = cardStr(c); return `<span style="color:${red(s[1]) ? "#ff7a85" : "#e8eef5"};font-weight:700">${s[0]}${SUIT_GLYPH[s[1]]}</span>`; }).join("");
export const bb = (chips, d = 1) => { const v = chips / 100; return (Math.abs(v - Math.round(v)) < 1e-9 ? v.toFixed(0) : v.toFixed(d)) + "bb"; };
export const pct = (x, d = 0) => (x == null || isNaN(x) ? "–" : (x * 100).toFixed(d) + "%");
export const signed = (x, d = 1) => (x >= 0 ? "+" : "") + x.toFixed(d);

export function actionColors(labels) {
  const sized = labels.map((l, i) => ({ l, i, amt: parseFloat(l.split(" ")[1]) })).filter((x) => /^(bet|raise)/.test(x.l)).sort((a, b) => a.amt - b.amt);
  const shades = ["#f2c14e", "#f2a33a", "#f2643a", "#e5397a"];
  const out = labels.map((l) => (l.startsWith("check") || l.startsWith("call") ? "#3fb950" : l === "fold" ? "#4c8dff" : l.startsWith("all-in") ? "#a46bff" : null));
  sized.forEach((x, k) => (out[x.i] = shades[Math.min(shades.length - 1, sized.length === 1 ? 1 : Math.round(k * (shades.length - 1) / (sized.length - 1)))]));
  return out;
}

export function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), ms); }

// ---- storage ----
// the key keeps the old project name so hands saved before the rename still load
const KEY = "gtoxploit.hands.v1";
let mem = null;
export function loadHands() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { mem = []; }
  return mem;
}
export function saveHands(h) { mem = h; try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* storage full or blocked: keep in memory */ } }
export function addHand(rec) { const h = loadHands(); h.push(rec); saveHands(h); return h; }

// stacked frequency fill for a grid cell
export function stackFill(parts) { // [[color, frac], ...]
  let acc = 0; const stops = [];
  for (const [c, f] of parts) { if (f <= 0) continue; stops.push(`${c} ${(acc * 100).toFixed(1)}% ${((acc + f) * 100).toFixed(1)}%`); acc += f; }
  if (acc < 0.999) stops.push(`#121820 ${(acc * 100).toFixed(1)}% 100%`);
  return `linear-gradient(90deg, ${stops.join(",")})`;
}
