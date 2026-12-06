// Play view: heads-up table vs archetype bots, hand recording, per-decision review.
import { ARCHETYPES, botAct } from "../core/bots.js";
import { COMBOS, gridLabel } from "../core/cards.js";
import { BB, act, legal, newHand, pot } from "../core/holdem.js";
import { posterior } from "../core/reader.js";
import { record } from "../core/sim.js";
import { $, LABELS, addHand, bb, cardHTML, cardsInline, loadHands, pct, saveHands, signed, toast } from "./ui.js";

const ORDER = ["tag", "station", "nit", "maniac", "balanced"];
const BLOCK = 25;
let hot = {};
let s = null, villain = "tag", busy = false, worker = null, onHandsChanged = () => {}, lastRec = null, selDecision = -1, mysteryBlock = -1;

export function initPlay({ grader, changed }) {
  worker = grader; onHandsChanged = changed;
  const sel = $("opp");
  for (const k of ORDER) sel.insertAdjacentHTML("beforeend", `<option value="${k}">${ARCHETYPES[k].name} only</option>`);
  sel.onchange = () => { if (!s || s.done) deal(); };
  worker.addEventListener("message", (e) => {
    if (e.data.type !== "graded") return;
    const hands = loadHands(), rec = hands.find((h) => h.id === e.data.id);
    if (!rec) return;
    rec.grades = e.data.grades; saveHands(hands);
    if (lastRec && lastRec.id === rec.id) { lastRec = rec; renderReview(); }
    renderSession(); onHandsChanged();
  });
  renderSession();
  // keyboard: F fold, C check/call, 1-3 bet sizes, A all-in (only while the table is on screen)
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !$("felt").offsetParent) return;
    const b = hot[e.key.toLowerCase()];
    if (b && b.isConnected) { e.preventDefault(); b.click(); }
  });
}

export function startIfIdle() { if (!s) deal(); }

function pickVillain(n) {
  const mode = $("opp").value, block = Math.floor(n / BLOCK);
  if (mode === "rotate") return ORDER[block % ORDER.length];
  if (mode === "mystery") {
    if (block !== mysteryBlock) {
      if (mysteryBlock >= 0) toast(`Mystery revealed: the last ${BLOCK} hands were vs a ${ARCHETYPES[villain].name}`, 5000);
      mysteryBlock = block;
      return ORDER[Math.floor(Math.random() * ORDER.length)];
    }
    return villain;
  }
  return mode;
}

function deal() {
  const hands = loadHands(), n = hands.length;
  villain = pickVillain(n);
  s = newHand({ button: n % 2, id: (hands.at(-1)?.id ?? 0) + 1 });
  s._seen = []; // what the villain did, for the "last action" label
  render();
  step();
}

function step() {
  render();
  if (s.done) return endHand();
  if (s.toAct === 1) {
    busy = true;
    setTimeout(() => {
      const a = botAct(s, ARCHETYPES[villain]);
      act(s, a);
      flash(1, s.log.at(-1));
      busy = false;
      step();
    }, +$("speed").value);
  }
}

function heroAct(a) {
  if (busy || !s || s.done || s.toAct !== 0) return;
  act(s, a);
  flash(0, s.log.at(-1));
  step();
}

function flash(seat, e) {
  const el = $("lastact");
  if (!e) return;
  const txt = (seat ? { fold: "folds", check: "checks", call: "calls", bet: "bets", raise: "raises to" } : { fold: "fold", check: "check", call: "call", bet: "bet", raise: "raise to" })[e.type] ?? e.type;
  el.textContent = `${seat ? "Villain" : "You"} ${txt}${e.type === "bet" || e.type === "raise" ? " " + bb(e.to) : ""}${e.allin ? " (all-in)" : ""}`;
  el.style.display = "block"; el.style.top = seat ? "45%" : "70%";
  clearTimeout(el._h); el._h = setTimeout(() => (el.style.display = "none"), 1400);
}

function endHand() {
  const rec = record(s, { heroSeat: 0, villain, id: s.id });
  addHand(rec);
  lastRec = rec; selDecision = -1;
  worker.postMessage({ type: "grade", rec });
  renderReview(); renderSession(); onHandsChanged();
  const r = rec.result[0];
  $("me-tag").innerHTML = r > 0 ? `<span style="color:var(--mint)">won ${bb(r)}</span>` : r < 0 ? `<span style="color:var(--red)">lost ${bb(-r)}</span>` : "split";
  setTimeout(deal, Math.max(1200, +$("speed").value * 3));
}

// ------------------------------------------------------------------ table rendering ----
function render() {
  const mystery = $("opp").value === "mystery";
  const prof = ARCHETYPES[villain];
  $("vil-name").textContent = mystery ? "Mystery player" : prof.name;
  $("vil-tag").textContent = mystery ? "who are they? watch their tendencies" : prof.blurb;
  $("vil-stack").textContent = bb(s.stacks[1]);
  $("me-stack").textContent = bb(s.stacks[0]);
  if (!s.done) $("me-tag").textContent = s.button === 0 ? "button · small blind" : "big blind";
  $("vil-plate").classList.toggle("turn", !s.done && s.toAct === 1);
  $("me-plate").classList.toggle("turn", !s.done && s.toAct === 0);
  $("me-cards").innerHTML = s.hole[0].map((c) => cardHTML(c)).join("");
  const show = s.done && s.showdown;
  $("vil-cards").innerHTML = s.hole[1].map((c) => cardHTML(show ? c : null)).join("");
  const board = s.done && s.showdown ? s.deck.slice(4, 9) : s.board;
  $("board").innerHTML = [0, 1, 2, 3, 4].map((i) => (board[i] != null ? cardHTML(board[i]) : `<div class="pc ghost"></div>`)).join("");
  $("pot").textContent = `pot ${bb(pot(s))}`;
  for (const [seat, id] of [[0, "me-bet"], [1, "vil-bet"]]) { const el = $(id); el.style.display = !s.done && s.bet[seat] ? "block" : "none"; el.textContent = bb(s.bet[seat]); }
  const d = $("dealer"); d.style.left = "calc(50% + 110px)"; d.style.top = s.button === 0 ? "auto" : "70px"; d.style.bottom = s.button === 0 ? "48px" : "auto";
  renderActions();
}

function renderActions() {
  const box = $("actions"), sizer = $("sizer");
  hot = {};
  if (!s || s.done || s.toAct !== 0) { box.innerHTML = s && s.done ? `<span class="muted">${resultLine()}</span>` : `<span class="muted">villain is thinking…</span>`; sizer.style.display = "none"; return; }
  const L = legal(s), P = pot(s), btns = [];
  if (L.canFold) btns.push(`<button class="btn fold" data-a="fold">Fold</button>`);
  btns.push(L.canCheck ? `<button class="btn pass" data-a="check">Check</button>` : `<button class="btn pass" data-a="call">Call ${bb(L.owe)}</button>`);
  const sizes = [];
  if (L.canRaise) {
    if (s.street === 0) {
      const facing = s.bet[1];
      if (facing <= BB) sizes.push(["Raise 2.5bb", 2.5 * BB], ["Raise 3bb", 3 * BB]);
      else sizes.push([`3x · ${bb(3 * facing)}`, 3 * facing], [`4x · ${bb(4 * facing)}`, 4 * facing]);
    } else {
      const facingBet = s.bet[1] > s.bet[0];
      if (!facingBet) for (const f of [0.33, 0.66, 1]) sizes.push([`Bet ${Math.round(f * 100)}% · ${bb(f * P)}`, s.bet[0] + f * P]);
      else for (const m of [2.5, 3.5]) sizes.push([`Raise ${bb(m * s.bet[1])}`, m * s.bet[1]]);
    }
    for (const [label, to] of sizes) if (to >= L.minRaiseTo && to < L.maxTo) btns.push(`<button class="btn agg" data-to="${Math.round(to)}">${label}</button>`);
    btns.push(`<button class="btn agg" data-to="${L.maxTo}" data-allin="1" style="border-color:#6b4fa8">All-in ${bb(L.maxTo)}</button>`);
  }
  box.innerHTML = btns.join("");
  let n = 0;
  box.querySelectorAll("button").forEach((b) => {
    b.onclick = () => (b.dataset.to ? heroAct({ type: "raise", to: +b.dataset.to }) : heroAct({ type: b.dataset.a }));
    const key = b.dataset.a === "fold" ? "f" : b.dataset.a ? "c" : b.dataset.allin ? "a" : String(++n);
    hot[key] = b;
    b.insertAdjacentHTML("beforeend", `<kbd>${key.toUpperCase()}</kbd>`);
  });
  if (L.canRaise && L.maxTo > L.minRaiseTo) {
    sizer.style.display = "flex";
    const r = $("size-range"); r.min = L.minRaiseTo; r.max = L.maxTo; r.step = 10; if (+r.value < L.minRaiseTo || +r.value > L.maxTo) r.value = L.minRaiseTo;
    const upd = () => ($("size-val").textContent = bb(+r.value));
    r.oninput = upd; upd();
    $("size-go").textContent = s.bet[1] > s.bet[0] || s.street === 0 ? "raise" : "bet";
    $("size-go").onclick = () => heroAct({ type: "raise", to: +r.value });
  } else sizer.style.display = "none";
}
function resultLine() {
  const r = s.result[0];
  const how = s.showdown ? `showdown: villain had ${cardsInline(s.hole[1])}` : s.log.at(-1)?.seat === 1 ? "villain folded" : "you folded";
  return `${r > 0 ? "You win " + bb(r) : r < 0 ? "You lose " + bb(-r) : "Split pot"} · ${how}`;
}

// ------------------------------------------------------------------ session + review ----
function renderSession() {
  const hands = loadHands(), n = hands.length;
  const net = hands.reduce((t, h) => t + h.result[h.heroSeat], 0);
  $("s-hands").textContent = n;
  $("s-net").textContent = (net >= 0 ? "+" : "") + bb(net);
  $("s-net").style.color = net >= 0 ? "var(--mint)" : "var(--red)";
  if (n >= 5) {
    const xs = hands.map((h) => h.result[h.heroSeat] / BB), m = xs.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
    $("s-bb100").textContent = signed(m * 100, 0);
    $("s-ci").textContent = `± ${((sd / Math.sqrt(n)) * 100).toFixed(0)} (1 s.e.) · mostly luck at this sample`;
  }
  const graded = hands.filter((h) => h.grades);
  const mist = graded.flatMap((h) => h.grades.filter((d) => d.mistake));
  $("s-mist").textContent = mist.length;
  $("s-mistc").textContent = mist.length ? `cost ${bb(mist.reduce((t, d) => t + d.mistake.cost, 0))} total` : "";
  const goal = n < 100 ? 100 : n < 250 ? 250 : 500;
  $("prog").style.width = Math.min(100, (n / goal) * 100) + "%";
  $("progtxt").textContent = `${n} / ${goal}`;
  $("sess-note").textContent = n < 100 ? `${100 - n} hands until your profile is reliable` : "profile unlocked: see My profile";
}

const STREET = ["pre", "flop", "turn", "river"];
function renderReview() {
  const rec = lastRec; if (!rec) return;
  const g = new Map((rec.grades || []).map((d) => [d.i, d]));
  $("rev-hdr").innerHTML = `${cardsInline(rec.hole[0])} vs ${$("opp").value === "mystery" ? "?" : ARCHETYPES[rec.villain].name} · <span style="color:${rec.result[0] >= 0 ? "var(--mint)" : "var(--red)"}">${signed(rec.result[0] / BB)}bb</span>`;
  const rows = rec.log.map((e, i) => {
    const me = e.seat === rec.heroSeat, d = g.get(i);
    const verbs = me ? { fold: "fold", check: "check", call: "call", bet: "bet", raise: "raise to" } : { fold: "folds", check: "checks", call: "calls", bet: "bets", raise: "raises to" };
    const what = verbs[e.type] + (e.type === "bet" || e.type === "raise" ? " " + bb(e.to) : "");
    let v = "";
    if (me) v = !rec.grades ? `<span class="verdict na">grading…</span>` : !d || d.street === 0 ? `<span class="verdict na">preflop</span>` : d.mistake ? `<span class="verdict bad">${d.mistake.type} · −${bb(d.mistake.cost)}</span>` : `<span class="verdict ok">✓ ok</span>`;
    return `<div class="ev ${me ? "hero" : ""} ${i === selDecision ? "sel" : ""}" data-i="${i}"><span class="st">${STREET[e.street]}</span><span><span class="who ${me ? "me" : ""}">${me ? "You" : "Villain"}</span> ${what}</span>${v}</div>`;
  });
  const board = rec.deck.slice(4, 9), shownBoard = rec.log.at(-1).street >= 1 || rec.showdown ? board.slice(0, rec.showdown ? 5 : [0, 3, 4, 5][rec.log.at(-1).street]) : [];
  $("review").innerHTML = `<div class="muted" style="margin-bottom:8px;font-size:12.5px">board ${shownBoard.length ? cardsInline(shownBoard) : "–"}${rec.showdown ? ` · villain showed ${cardsInline(rec.hole[1])}` : ""}</div><div class="timeline">${rows.join("")}</div><div id="decision"></div>`;
  $("review").querySelectorAll(".ev").forEach((el) => (el.onclick = () => { selDecision = +el.dataset.i; renderReview(); }));
  const pick = selDecision >= 0 ? selDecision : [...g.values()].find((d) => d.mistake)?.i ?? [...g.values()].filter((d) => d.street > 0).at(-1)?.i;
  if (pick != null) showDecision(rec, pick, g.get(pick));
}

function showDecision(rec, i, d) {
  const e = rec.log[i], prof = ARCHETYPES[rec.villain];
  // their range right before this action (if it was ours) or right after (if it was theirs)
  const upTo = e.seat === rec.heroSeat ? i : i + 1;
  const st = rec.log[i].street, board = rec.deck.slice(4, 4 + [0, 3, 4, 5][st]);
  const w = posterior(rec, 1 - rec.heroSeat, prof, upTo, [...rec.hole[rec.heroSeat], ...board]);
  drawRange(w);
  $("range-hdr").textContent = `${STREET[st]} · after ${upTo} actions`;
  const box = $("decision");
  if (!d) { box.innerHTML = e.seat === rec.heroSeat ? "" : `<div class="decision">Villain's range after this action is on the right. Brighter cells = more of their combos.</div>`; return; }
  if (d.street === 0) { box.innerHTML = `<div class="decision">Preflop decisions are scored in <b>My profile</b> by how often you open, defend and 3-bet, compared with the reference player.</div>`; return; }
  const lines = [`<b>Your equity vs their range:</b> ${pct(d.eq, 1)}`];
  if (d.kind === "facing") {
    lines.push(`<b>Price:</b> call ${bb(d.owe)} to win ${bb(d.pot)} → you need ${pct(d.need, 1)}`);
    lines.push(`<b>EV of calling</b> (this street): ${signed(d.evCall / BB, 2)}bb vs fold 0bb`);
  } else {
    lines.push(`<b>If you bet ${bb(d.betSize)}:</b> they fold ${pct(d.fold)}, call ${pct(d.callP)} → EV ${signed(d.evBet / BB, 2)}bb`);
    lines.push(`<b>If you check:</b> ≈ ${signed(d.evCheck / BB, 2)}bb (equity × pot)`);
  }
  const verdict = d.mistake ? `<span style="color:var(--red)">${d.mistake.type}: about ${bb(d.mistake.cost)} given up.</span> ${advice(d, prof)}` : `<span style="color:var(--mint)">Fine decision.</span>`;
  box.innerHTML = `<div class="decision">${lines.join("<br>")}<div style="margin-top:6px">${verdict}</div><div class="dim" style="font-size:11.5px;margin-top:6px">EVs count this street only (exact on the river, estimates before).</div></div>`;
}
export function advice(d, prof) {
  const t = d.mistake.type;
  if (t === "overfold") return `Against a ${prof.name}, this spot has enough bluffs: you only needed ${pct(d.need)}.`;
  if (t === "overcall") return `A ${prof.name}'s range here is too strong for this price.`;
  if (t === "missed value") return `Their range calls with worse often enough to bet.`;
  if (t === "missed bluff") return `They fold ${pct(d.fold)} to a bet here: free money.`;
  if (t.startsWith("bluff")) return `They don't fold enough: a ${prof.name} calls ${pct(d.callP)}.`;
  return "Their calling range is ahead of you.";
}

export function drawRange(w, gridId = "range-grid", cardId = "range-card") {
  if (cardId) $(cardId).style.display = "block";
  const cls = new Map();
  let max = 0;
  for (let i = 0; i < COMBOS.length; i++) { if (!w[i]) continue; const l = gridLabel(i); cls.set(l, (cls.get(l) || 0) + w[i]); }
  const per = new Map([...cls].map(([l, v]) => [l, v / (l.length === 2 ? 6 : l[2] === "s" ? 4 : 12)]));
  for (const v of per.values()) max = Math.max(max, v);
  let html = "";
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) {
    const l = LABELS[r][c], v = (per.get(l) || 0) / (max || 1);
    const col = v > 0.01 ? `rgba(242,163,58,${(0.15 + 0.85 * v).toFixed(2)})` : "#121820";
    html += `<div class="c ${v <= 0.01 ? "out" : ""}"><i style="background:${col}"></i><b>${l}</b></div>`;
  }
  $(gridId).innerHTML = html;
}
