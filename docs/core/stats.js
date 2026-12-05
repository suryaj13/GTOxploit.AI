// Turn a pile of played hands into a strategy profile and a ranked list of leaks.
import { BB } from "./holdem.js";
import { bucket, BUCKETS, classOf, strength } from "./strength.js";
import { replay } from "./reader.js";

const ratio = (a, b) => (b ? a / b : null);

// ---- counting -------------------------------------------------------------------------------------
export function profile(records) {
  const c = { hands: records.length, vpip: 0, pfr: 0, sbHands: 0, sbOpen: 0, sbLimp: 0, sbFold: 0, bbVsOpen: 0, bbFold: 0, bb3b: 0, bbCall: 0,
    face3b: 0, fold3b: 0, call3b: 0, fourb: 0, cbetChance: 0, cbet: 0, faceCbet: 0, foldCbet: 0, raiseCbet: 0, sawFlop: 0, wtsd: 0, wsd: 0,
    aggr: 0, calls: 0, net: 0, riverChance: 0, riverBet: 0, riverBluff: 0 };
  const table = {}; // street → situation → bucket → action counts
  const grid = {}; // preflop class → {n, raise, call, fold} for first decision in each seat
  const byVillain = {};
  for (const rec of records) {
    const h = rec.heroSeat, sb = rec.button === h;
    c.net += rec.result[h];
    const bv = (byVillain[rec.villain] ??= { hands: 0, net: 0 }); bv.hands++; bv.net += rec.result[h];
    const pre = rec.log.filter((e) => e.street === 0);
    const heroPre = pre.filter((e) => e.seat === h);
    if (heroPre.some((e) => e.type === "call" || e.type === "raise") && !(heroPre.length === 1 && heroPre[0].type === "check")) c.vpip++;
    if (heroPre.some((e) => e.type === "raise")) c.pfr++;
    const first = heroPre[0];
    const raisesBefore = (idx) => pre.slice(0, idx).filter((e) => e.type === "raise").length;
    if (first) {
      const cls = classOf(rec.hole[h]);
      const key = (sb ? "SB" : "BB") + ":" + cls;
      const g = (grid[key] ??= { n: 0, raise: 0, call: 0, fold: 0, check: 0 });
      g.n++; g[first.type] = (g[first.type] || 0) + 1;
    }
    if (sb && first) { c.sbHands++; if (first.type === "raise") c.sbOpen++; else if (first.type === "call") c.sbLimp++; else if (first.type === "fold") c.sbFold++; }
    if (!sb && first && raisesBefore(pre.indexOf(first)) === 1) { c.bbVsOpen++; if (first.type === "fold") c.bbFold++; else if (first.type === "raise") c.bb3b++; else c.bbCall++; }
    // facing a 3-bet as the opener
    pre.forEach((e, idx) => {
      if (e.seat !== h || raisesBefore(idx) !== 2) return;
      const myRaises = pre.slice(0, idx).filter((x) => x.seat === h && x.type === "raise").length;
      if (myRaises !== 1) return;
      c.face3b++; if (e.type === "fold") c.fold3b++; else if (e.type === "call") c.call3b++; else c.fourb++;
    });
    const pfAggr = [...pre].reverse().find((e) => e.type === "raise")?.seat;
    const flop = rec.log.filter((e) => e.street === 1);
    if (flop.length) {
      c.sawFlop++;
      const heroFlop = flop.filter((e) => e.seat === h);
      if (pfAggr === h) {
        const idx = flop.findIndex((e) => e.seat === h);
        const before = flop.slice(0, idx);
        if (idx >= 0 && !before.some((e) => e.type === "bet")) { c.cbetChance++; if (flop[idx].type === "bet") c.cbet++; }
      } else if (pfAggr === 1 - h) {
        const vb = flop.findIndex((e) => e.seat !== h && e.type === "bet");
        const resp = vb >= 0 ? flop.slice(vb + 1).find((e) => e.seat === h) : null;
        if (resp) { c.faceCbet++; if (resp.type === "fold") c.foldCbet++; if (resp.type === "raise") c.raiseCbet++; }
      }
      void heroFlop;
      if (rec.showdown) { c.wtsd++; if (rec.result[h] > 0) c.wsd++; }
    }
    // postflop aggression + bucket table (hero's real cards are known)
    const deck = rec.deck, boards = [[], deck.slice(4, 7), deck.slice(4, 8), deck.slice(4, 9)];
    let facing = false, lastStreet = -1;
    for (const e of rec.log) {
      if (e.street !== lastStreet) { facing = false; lastStreet = e.street; }
      if (e.seat !== h) { if (e.type === "bet" || e.type === "raise") facing = true; continue; }
      if (e.street === 0) continue;
      if (e.type === "bet" || e.type === "raise") c.aggr++; if (e.type === "call") c.calls++;
      const b = bucket(strength(rec.hole[h], boards[e.street]));
      const sit = facing ? "facing" : "open";
      const t = (((table[e.street] ??= {})[sit] ??= {})[b] ??= { n: 0, fold: 0, call: 0, check: 0, bet: 0, raise: 0 });
      t.n++; t[e.type]++;
      if (e.street === 3 && !facing) { c.riverChance++; if (e.type === "bet") { c.riverBet++; if (b === "air" || b === "draw") c.riverBluff++; } }
      if (e.type === "bet" || e.type === "raise") facing = false;
    }
  }
  const stats = {
    hands: c.hands, bb100: c.hands ? (c.net / BB / c.hands) * 100 : 0, netBB: c.net / BB,
    vpip: ratio(c.vpip, c.hands), pfr: ratio(c.pfr, c.hands),
    sbOpen: ratio(c.sbOpen, c.sbHands), sbLimp: ratio(c.sbLimp, c.sbHands), sbFold: ratio(c.sbFold, c.sbHands),
    bbFoldVsOpen: ratio(c.bbFold, c.bbVsOpen), bb3bet: ratio(c.bb3b, c.bbVsOpen), bbCallVsOpen: ratio(c.bbCall, c.bbVsOpen),
    foldVs3bet: ratio(c.fold3b, c.face3b), fourbet: ratio(c.fourb, c.face3b),
    cbet: ratio(c.cbet, c.cbetChance), foldToCbet: ratio(c.foldCbet, c.faceCbet), raiseCbet: ratio(c.raiseCbet, c.faceCbet),
    af: c.calls ? c.aggr / c.calls : c.aggr ? Infinity : null, wtsd: ratio(c.wtsd, c.sawFlop), wsd: ratio(c.wsd, c.wtsd),
    riverBet: ratio(c.riverBet, c.riverChance), riverBluffShare: ratio(c.riverBluff, c.riverBet),
    samples: { sb: c.sbHands, bbVsOpen: c.bbVsOpen, face3b: c.face3b, cbet: c.cbetChance, faceCbet: c.faceCbet, flop: c.sawFlop, wtsd: c.wtsd, river: c.riverChance },
  };
  for (const v of Object.values(byVillain)) v.bb100 = (v.net / BB / v.hands) * 100;
  return { stats, table, grid, byVillain };
}

// ---- archetype match --------------------------------------------------------------------------------
// distance in a few interpretable dimensions to each archetype's measured stats (reference-stats.js)
export function classify(stats, reference) {
  const dims = [["vpip", 1], ["pfr", 1], ["bbFoldVsOpen", 0.6], ["foldToCbet", 0.6], ["cbet", 0.5], ["wtsd", 0.5], ["afNorm", 0.8]];
  const norm = (s) => ({ ...s, afNorm: s.af == null ? null : Math.min(1, (s.af === Infinity ? 6 : s.af) / 6) });
  const me = norm(stats), out = [];
  for (const [key, ref] of Object.entries(reference)) {
    const r = norm(ref);
    let d = 0, wsum = 0;
    for (const [k, w] of dims) if (me[k] != null && r[k] != null) { d += w * (me[k] - r[k]) ** 2; wsum += w; }
    out.push({ key, dist: wsum ? Math.sqrt(d / wsum) : 1 });
  }
  out.sort((a, b) => a.dist - b.dist);
  const sims = out.map((o) => ({ ...o, match: Math.max(0, 1 - o.dist / 0.45) }));
  return sims;
}

// ---- leaks --------------------------------------------------------------------------------------------
// 1) EV mistakes graded against each villain's exact range, summed by category
// 2) frequency stats outside the reference band of the Balanced player
export function leaks(records, stats, reference) {
  const cats = new Map();
  for (const rec of records) {
    for (const d of rec.grades || []) {
      if (!d.mistake) continue;
      const key = `${["preflop", "flop", "turn", "river"][d.street]}|${d.mistake.type}|${rec.villain}`;
      const c = cats.get(key) ?? { street: d.street, type: d.mistake.type, villain: rec.villain, n: 0, cost: 0, examples: [] };
      c.n++; c.cost += d.mistake.cost; if (c.examples.length < 3) c.examples.push({ id: rec.id, i: d.i });
      cats.set(key, c);
    }
  }
  const n = Math.max(1, records.length);
  const ev = [...cats.values()].map((c) => ({ ...c, bb100: (c.cost / BB / n) * 100 })).sort((a, b) => b.cost - a.cost);

  const base = reference.balanced, freq = [];
  const check = (key, label, tooHigh, tooLow, minSample, tol = 0.1) => {
    const v = stats[key], r = base[key], ns = minSample;
    if (v == null || r == null || ns < 8) return;
    const diff = v - r;
    if (Math.abs(diff) < tol) return;
    freq.push({ key, label, value: v, ref: r, diff, advice: diff > 0 ? tooHigh : tooLow, sample: ns, severity: Math.abs(diff) * Math.sqrt(ns) });
  };
  const S = stats.samples;
  check("sbOpen", "Button open frequency", "you open very wide; fine vs passive players, punished by 3-bettors", "you fold the button too often: heads-up the button should play most hands", S.sb);
  check("sbLimp", "Button limping", "you limp a lot; raising wins the blinds more often", "", S.sb);
  check("bbFoldVsOpen", "Big blind folds vs a raise", "you over-fold the big blind; you're getting a good price to defend", "you defend almost everything; tighten the worst offsuit hands", S.bbVsOpen);
  check("bb3bet", "Big blind 3-bets", "very 3-bet happy; make sure it's for value or with blockers", "you rarely 3-bet; you let the button realize equity cheaply", S.bbVsOpen, 0.07);
  check("foldVs3bet", "Fold to 3-bet", "you fold too much to 3-bets; opponents can 3-bet you light", "you rarely fold to 3-bets; you're calling out of position with dominated hands", S.face3b);
  check("cbet", "Flop c-bet", "you c-bet almost always; observant players will float and raise", "you give up the initiative too often on the flop", S.cbet);
  check("foldToCbet", "Fold to flop c-bet", "you fold to c-bets too much: the easiest leak to attack", "you rarely fold to c-bets; you may be calling with nothing to realize", S.faceCbet);
  check("wtsd", "Went to showdown", "you go to showdown a lot: calling down too light", "you rarely reach showdown: you're being bluffed off hands", S.flop);
  check("riverBluffShare", "Share of your river bets that are bluffs", "too many river bluffs: good players call you down", "you almost never bluff the river: your bets are easy to fold against", S.river, 0.12);
  freq.sort((a, b) => b.severity - a.severity);
  return { ev, freq };
}

export { BUCKETS };
export const pct = (x, d = 0) => (x == null ? "–" : (x * 100).toFixed(d) + "%");
export function replayStates(rec) { const out = []; replay(rec, (s, e) => out.push({ s, e })); return out; }
