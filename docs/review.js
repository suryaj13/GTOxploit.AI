// Review a typed hand: parse, grade each of your decisions against the chosen opponent type's
// exact range, and recommend the decision you're stuck on.
import { ARCHETYPES } from "./core/bots.js";
import { BB } from "./core/holdem.js";
import { EXAMPLE, parseHand } from "./core/parse.js";
import { grade, posterior } from "./core/reader.js";
import { advice, drawRange } from "./play.js";
import { $, bb, cardsInline, pct, signed } from "./ui.js";

const STREET = ["pre", "flop", "turn", "river"];
let last = null, sel = -1;

export function initReview() {
  $("rv-vil").innerHTML = Object.entries(ARCHETYPES).map(([k, a]) => `<option value="${k}">${a.name}: ${a.blurb}</option>`).join("");
  $("rv-text").value = EXAMPLE;
  $("rv-vil").value = "station";
  $("rv-go").onclick = run;
  $("rv-example").onclick = () => { $("rv-text").value = EXAMPLE; run(); };
  $("rv-text").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run(); });
}

function run() {
  $("rv-err").textContent = "";
  let parsed;
  try { parsed = parseHand($("rv-text").value, { villain: $("rv-vil").value }); }
  catch (err) { $("rv-err").textContent = err.message; return; }
  const prof = ARCHETYPES[parsed.rec.villain];
  // grade what happened, plus a hypothetical action at the pending decision
  let rec = parsed.rec, pendingIdx = -1;
  if (parsed.pending) {
    const s = parsed.state, facing = s.bet[1 - s.toAct] > s.bet[s.toAct];
    rec = { ...rec, log: [...rec.log, { street: s.street, seat: rec.heroSeat, type: facing ? "call" : "check", to: s.bet[1 - s.toAct] }] };
    pendingIdx = rec.log.length - 1;
  }
  const g = grade(rec, prof);
  last = { rec, g: new Map(g.map((d) => [d.i, d])), prof, pendingIdx, waitingOn: parsed.waitingOn };
  sel = pendingIdx >= 0 ? pendingIdx : (g.find((d) => d.mistake)?.i ?? g.filter((d) => d.street > 0).at(-1)?.i ?? -1);
  render();
}

function render() {
  const { rec, g, prof, pendingIdx } = last;
  const board = rec.deck.slice(4, 4 + [0, 3, 4, 5][rec.log.at(-1)?.street ?? 0]);
  $("rv-hdr").innerHTML = `${cardsInline(rec.hole[rec.heroSeat])} vs ${prof.name}`;
  const rows = rec.log.map((e, i) => {
    const me = e.seat === rec.heroSeat, d = g.get(i);
    const verbs = me ? { fold: "fold", check: "check", call: "call", bet: "bet", raise: "raise to" } : { fold: "folds", check: "checks", call: "calls", bet: "bets", raise: "raises to" };
    const what = i === pendingIdx ? "<b>? your decision</b>" : verbs[e.type] + (e.type === "bet" || e.type === "raise" ? " " + bb(e.to) : "");
    let v = "";
    if (me && i !== pendingIdx) v = !d || d.street === 0 ? `<span class="verdict na">preflop</span>` : d.mistake ? `<span class="verdict bad">${d.mistake.type} · −${bb(d.mistake.cost)}</span>` : `<span class="verdict ok">✓ ok</span>`;
    if (i === pendingIdx) v = `<span class="verdict" style="background:#3a2a12;color:#ffd479">decide</span>`;
    return `<div class="ev ${me ? "hero" : ""} ${i === sel ? "sel" : ""}" data-i="${i}"><span class="st">${STREET[e.street]}</span><span><span class="who ${me ? "me" : ""}">${me ? "You" : "Villain"}</span> ${what}</span>${v}</div>`;
  });
  $("rv-out").innerHTML = `<div class="muted" style="margin-bottom:8px;font-size:12.5px">board ${board.length ? cardsInline(board) : "–"}${last.waitingOn ? " · the hand stops with the villain to act" : ""}</div>
    ${pendingIdx >= 0 ? recommendation(g.get(pendingIdx), prof) : ""}
    <div class="timeline">${rows.join("")}</div><div id="rv-decision"></div>`;
  $("rv-out").querySelectorAll(".ev").forEach((el) => (el.onclick = () => { sel = +el.dataset.i; render(); }));
  if (sel >= 0) detail(sel);
}

function recommendation(d, prof) {
  if (!d) return "";
  if (d.street === 0) return `<div class="decision"><b>Preflop:</b> typed-hand grading starts on the flop. Preflop leaks show up in your profile from hands you play here.</div>`;
  let pick, why;
  if (d.kind === "facing") {
    pick = d.evCall > 0 ? "CALL" : "FOLD";
    why = `You have <b>${pct(d.eq, 1)}</b> against a ${prof.name}'s range here and need <b>${pct(d.need, 1)}</b> to call ${bb(d.owe)} into ${bb(d.pot)}. Calling is worth ${signed(d.evCall / BB, 2)}bb vs folding.`;
  } else {
    pick = d.evBet > d.evCheck ? `BET ${bb(d.betSize)}` : "CHECK";
    why = `Betting ${bb(d.betSize)}: a ${prof.name} folds ${pct(d.fold)}, calls ${pct(d.callP)} → ${signed(d.evBet / BB, 2)}bb. Checking ≈ ${signed(d.evCheck / BB, 2)}bb. Your equity vs their range: ${pct(d.eq, 1)}.`;
  }
  const good = pick !== "FOLD" && pick !== "CHECK";
  return `<div class="card" style="margin:0 0 10px;border-color:${good ? "#2f8a66" : "#2d4f8a"}"><div class="muted" style="font-size:11px;letter-spacing:.08em;text-transform:uppercase">vs a ${prof.name}, the play is</div>
    <div style="font:800 30px var(--mono);color:${good ? "var(--mint)" : "#8fb4ff"};margin:2px 0 6px">${pick}</div><div style="font-size:13px;color:#c7d0db">${why}</div>
    <div class="dim" style="font-size:11.5px;margin-top:6px">${d.street === 3 ? "River: exact against their range." : "Before the river this counts only the current street (no implied odds)."} Try other opponent types above: the answer often flips.</div></div>`;
}

function detail(i) {
  const { rec, g, prof } = last, e = rec.log[i], d = g.get(i);
  const upTo = e.seat === rec.heroSeat ? i : i + 1;
  const board = rec.deck.slice(4, 4 + [0, 3, 4, 5][e.street]);
  drawRange(posterior(rec, 1 - rec.heroSeat, prof, upTo, [...rec.hole[rec.heroSeat], ...board]), "rv-range", "rv-range-card");
  $("rv-range-hdr").textContent = `${STREET[e.street]} · a ${prof.name}'s range ${e.seat === rec.heroSeat ? "before your action" : "after this action"}`;
  const box = $("rv-decision");
  if (!d || d.street === 0 || i === last.pendingIdx) { box.innerHTML = ""; return; }
  const lines = [`<b>Your equity vs their range:</b> ${pct(d.eq, 1)}`];
  if (d.kind === "facing") { lines.push(`<b>Price:</b> call ${bb(d.owe)} to win ${bb(d.pot)} → you need ${pct(d.need, 1)}`); lines.push(`<b>EV of calling</b>: ${signed(d.evCall / BB, 2)}bb vs fold 0bb`); }
  else { lines.push(`<b>If you bet ${bb(d.betSize)}:</b> they fold ${pct(d.fold)}, call ${pct(d.callP)} → EV ${signed(d.evBet / BB, 2)}bb`); lines.push(`<b>If you check:</b> ≈ ${signed(d.evCheck / BB, 2)}bb`); }
  box.innerHTML = `<div class="decision">${lines.join("<br>")}<div style="margin-top:6px">${d.mistake ? `<span style="color:var(--red)">${d.mistake.type}: about ${bb(d.mistake.cost)} given up.</span> ${advice(d, prof)}` : `<span style="color:var(--mint)">Fine decision.</span>`}</div></div>`;
}
