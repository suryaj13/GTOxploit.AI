// Exploit Lab: lock an opponent's river strategy, solve GTO vs max exploit, explore the difference.
import { PROFILES, RIVER_BUCKETS, BUCKET_INFO, SPOTS } from "../core/lock.js";
import { parseBoard } from "../core/cards.js";
import { $, LABELS, actionColors, cardsInline, pct, signed, stackFill } from "./ui.js";

let worker, tree = null, summary = null, path = [], lambda = 1, view = null, profile = null, presetKey = "station", youProfile = null, solving = false;

export function initLab(w) {
  worker = w;
  $("lab-spot").innerHTML = Object.entries(SPOTS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join("");
  $("lab-spot").value = "btn_vs_bb_srp";
  $("lab-spot").onchange = spotInfo; spotInfo();
  renderPresets(); setProfile(PROFILES.station, "station");
  $("lab-bucket-info").innerHTML = RIVER_BUCKETS.map((b) => `<b style="color:var(--fg)">${b}</b>: ${BUCKET_INFO[b]}`).join("<br>");
  $("lab-run").onclick = run;
  $("lab-lambda").oninput = () => { lambda = +$("lab-lambda").value / 10; lambdaTxt(); requestView(); drawFrontier(); };
  $("lab-mode").onchange = () => view && renderView();
  worker.addEventListener("message", (e) => {
    const m = e.data;
    if (m.type === "labProgress") $("lab-status").textContent = `solving GTO… iteration ${m.t}, exploitability ${m.expl.toFixed(2)}% pot`;
    if (m.type === "labReady") { solving = false; $("lab-run").disabled = false; tree = m.tree; summary = m.summary; path = tree[0].player === summary.hero ? [] : [Math.max(0, tree[0].actions.indexOf("check"))]; $("lab-status").textContent = `solved in ${(m.ms / 1000).toFixed(1)}s · ${summary.iterations} iterations · GTO within ${summary.exploitability.toFixed(2)}% of pot`; renderEV(); drawFrontier(); requestView(); }
    if (m.type === "labView") { view = m.view; renderView(); }
    if (m.type === "error" && solving) { solving = false; $("lab-run").disabled = false; $("lab-status").textContent = "error: " + m.message; }
  });
  lambdaTxt();
}

export function labWithYou(p) { youProfile = p; renderPresets(); setProfile(p, "you"); run(); }
export function labAutoRun() { if (!summary && !solving) run(); }

function spotInfo() {
  const s = SPOTS[$("lab-spot").value];
  $("lab-spot-info").innerHTML = `board ${cardsInline(parseBoard(s.board))} · pot ${s.tree.pot}bb · stack ${s.tree.stack}bb · you are <b>${s.hero === 0 ? "OOP" : "IP"}</b>`;
}

function renderPresets() {
  const items = [...Object.entries(PROFILES).map(([k, p]) => [k, p.name]), ...(youProfile ? [["you", "You (from your hands)"]] : [])];
  $("lab-presets").innerHTML = items.map(([k, n]) => `<button data-k="${k}" class="${k === presetKey ? "on" : ""}">${n}</button>`).join("");
  $("lab-presets").querySelectorAll("button").forEach((b) => (b.onclick = () => setProfile(b.dataset.k === "you" ? youProfile : PROFILES[b.dataset.k], b.dataset.k)));
}

function setProfile(p, key) {
  presetKey = key; profile = JSON.parse(JSON.stringify(p));
  $("lab-presets").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.k === key));
  $("lab-sizing").value = profile.sizing || "mixed";
  const cell = (b, f) => `<input type="number" min="0" max="100" step="5" data-b="${b}" data-f="${f}" value="${Math.round((profile[b][f] ?? 0) * 100)}">`;
  $("lab-lock").innerHTML = `<tr><th></th><th>bet %<br><span class="dim">when checked to</span></th><th colspan="3">facing a bet: fold · call · raise %</th></tr>` +
    RIVER_BUCKETS.map((b) => `<tr><td title="${BUCKET_INFO[b]}">${b}</td><td>${cell(b, "bet")}</td><td>${cell(b, "fold")}</td><td>${cell(b, "call")}</td><td>${cell(b, "raise")}</td></tr>`).join("");
  $("lab-lock").querySelectorAll("input").forEach((inp) => (inp.onchange = () => {
    profile[inp.dataset.b][inp.dataset.f] = Math.max(0, Math.min(100, +inp.value)) / 100;
    if (inp.dataset.f !== "bet") { // keep fold/call/raise summing to 100 by adjusting call
      const r = profile[inp.dataset.b]; if (inp.dataset.f !== "call") r.call = Math.max(0, 1 - r.fold - r.raise);
      const t = r.fold + r.call + r.raise || 1; r.fold /= t; r.call /= t; r.raise /= t;
      setProfile({ ...profile, name: "Custom" }, "custom");
    }
  }));
}

function run() {
  if (solving) return;
  profile.sizing = $("lab-sizing").value;
  solving = true; $("lab-run").disabled = true;
  $("lab-status").textContent = "building tree…";
  worker.postMessage({ type: "lab", spot: SPOTS[$("lab-spot").value], profile, target: 0.3 });
}

function lambdaTxt() { $("lab-lambda-txt").textContent = lambda === 0 ? "0% · pure GTO" : lambda === 1 ? "100% · maximum exploit" : `${Math.round(lambda * 100)}% of the way from GTO to max exploit`; }
function requestView() { if (tree) worker.postMessage({ type: "labView", path, lambda }); }

function renderEV() {
  const e = summary.ev, gain = e.exploitVsLocked - e.gtoVsLocked;
  $("lab-ev").innerHTML = `
    <div class="evcard"><div class="k">GTO vs GTO</div><div class="v">${e.gtoVsGto.toFixed(2)}</div><div class="d muted">what the spot is worth</div></div>
    <div class="evcard"><div class="k">GTO vs ${profile.name}</div><div class="v">${e.gtoVsLocked.toFixed(2)}</div><div class="d" style="color:${e.gtoVsLocked >= e.gtoVsGto ? "var(--mint)" : "var(--red)"}">${signed(e.gtoVsLocked - e.gtoVsGto, 2)}bb from their mistakes</div></div>
    <div class="evcard win"><div class="k">Max exploit vs ${profile.name}</div><div class="v">${e.exploitVsLocked.toFixed(2)}</div><div class="d" style="color:var(--mint)">${signed(gain, 2)}bb more by adjusting (${signed((gain / summary.pot) * 100, 1)}% pot)</div></div>`;
}

function drawFrontier() {
  if (!summary) return;
  const cv = $("lab-frontier"), dpr = devicePixelRatio || 1, W = cv.clientWidth, H = 230;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, W, H);
  const f = summary.frontier, L = 52, R = 14, T = 14, B = 34;
  const xs = f.map((p) => p.risk), ys = f.map((p) => p.ev);
  const x0 = Math.min(0, ...xs), x1 = Math.max(...xs) * 1.08 || 1, y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.15 || 0.1;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - (v - (y0 - pad)) / (y1 + pad - (y0 - pad))) * (H - T - B);
  ctx.strokeStyle = "#1e252f"; ctx.fillStyle = "#5b6676"; ctx.font = "10.5px ui-monospace, Menlo, monospace"; ctx.textAlign = "right";
  for (let k = 0; k <= 4; k++) { const v = y0 - pad + (k / 4) * (y1 - y0 + 2 * pad), yy = Y(v); ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(W - R, yy); ctx.stroke(); ctx.fillText(v.toFixed(2), L - 6, yy + 3); }
  ctx.textAlign = "center"; for (let k = 0; k <= 4; k++) { const v = x0 + (k / 4) * (x1 - x0); ctx.fillText(v.toFixed(2), X(v), H - 18); }
  ctx.fillStyle = "#8a96a6"; ctx.font = "11px Inter, system-ui"; ctx.fillText("bb you'd lose if they counter-adjusted (risk) →", (L + W - R) / 2, H - 3);
  ctx.save(); ctx.translate(12, (T + H - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("EV vs this opponent (bb)", 0, 0); ctx.restore();
  ctx.strokeStyle = "#7ee2b8"; ctx.lineWidth = 2.2; ctx.beginPath(); f.forEach((p, i) => (i ? ctx.lineTo(X(p.risk), Y(p.ev)) : ctx.moveTo(X(p.risk), Y(p.ev)))); ctx.stroke();
  f.forEach((p) => { ctx.fillStyle = "#7ee2b855"; ctx.beginPath(); ctx.arc(X(p.risk), Y(p.ev), 3, 0, 7); ctx.fill(); });
  const cur = f[Math.round(lambda * 10)];
  ctx.fillStyle = "#ffd479"; ctx.beginPath(); ctx.arc(X(cur.risk), Y(cur.ev), 6, 0, 7); ctx.fill();
  ctx.fillStyle = "#e8eef5"; ctx.font = "600 11px Inter, system-ui"; ctx.textAlign = "left";
  ctx.fillText("GTO", X(f[0].risk) + 8, Y(f[0].ev) + 4); ctx.textAlign = "right"; ctx.fillText("max exploit", X(f[10].risk) - 8, Y(f[10].ev) - 8);
}

function renderView() {
  const v = view, mode = $("lab-mode").value;
  renderCrumbs();
  if (v.terminal) { $("lab-acts").innerHTML = ""; $("lab-grid").innerHTML = `<div class="empty" style="grid-column:1/-1">${v.folder != null ? (v.folder === summary.hero ? "You fold." : "They fold.") : "Showdown."} Use the breadcrumbs to go back.</div>`; $("lab-buckets").innerHTML = ""; $("lab-diffs").innerHTML = ""; $("lab-legend").innerHTML = ""; return; }
  const colors = actionColors(v.actions);
  $("lab-who").innerHTML = v.isHero ? `<span class="pill">you to act</span>` : `<span class="pill warn">🔒 ${profile.name} (locked)</span>`;
  $("lab-acts").innerHTML = v.actions.map((a, i) => `<button class="act" data-a="${i}"><div class="nm"><i style="background:${colors[i]}"></i>${a}</div><div class="s">${pct(v.freq[i], 1)} · EV ${v.actionEV[i] == null ? "–" : v.actionEV[i].toFixed(2)}</div><div class="bar" style="width:${v.freq[i] * 100}%;background:${colors[i]}"></div></button>`).join("");
  $("lab-acts").querySelectorAll(".act").forEach((b) => (b.onclick = () => { path = [...path, +b.dataset.a]; requestView(); }));
  // grid
  const cls = new Map();
  for (const h of v.hands) {
    const g = cls.get(h.g) ?? { w: 0, s: new Array(v.actions.length).fill(0), gto: new Array(v.actions.length).fill(0) };
    g.w += h.w; h.s.forEach((x, a) => (g.s[a] += h.w * x)); h.gto.forEach((x, a) => (g.gto[a] += h.w * x)); cls.set(h.g, g);
  }
  let html = "";
  const aggrIdx = v.actions.map((l, i) => (/^(bet|raise|all-in)/.test(l) ? i : -1)).filter((i) => i >= 0);
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) {
    const l = LABELS[r][c], g = cls.get(l);
    if (!g) { html += `<div class="c out"><b>${l}</b></div>`; continue; }
    const s = g.s.map((x) => x / g.w), gt = g.gto.map((x) => x / g.w);
    let bg;
    if (mode === "diff") { const d = aggrIdx.reduce((t, i) => t + s[i] - gt[i], 0); bg = d > 0 ? `rgba(242,100,58,${Math.min(1, Math.abs(d) * 1.5).toFixed(2)})` : `rgba(76,141,255,${Math.min(1, Math.abs(d) * 1.5).toFixed(2)})`; }
    else bg = stackFill((mode === "gto" ? gt : s).map((x, a) => [colors[a], x]));
    html += `<div class="c" title="${l}"><i style="background:${bg}"></i><b>${l}</b></div>`;
  }
  $("lab-grid").innerHTML = html;
  $("lab-legend").innerHTML = mode === "diff" ? `<span><i style="background:#f2643a"></i>more aggressive than GTO</span><span><i style="background:#4c8dff"></i>more passive than GTO</span>`
    : v.actions.map((a, i) => `<span><i style="background:${colors[i]}"></i>${a}</span>`).join("");
  // buckets
  const B = v.buckets;
  $("lab-buckets").innerHTML = `<tr><th>bucket</th>${v.actions.map((a, i) => `<th style="color:${colors[i]}">${a}</th>`).join("")}</tr>` +
    RIVER_BUCKETS.filter((b) => B.cur[b].w > 0).map((b) => `<tr><td>${b}</td>${v.actions.map((_, i) => { const c = B.cur[b].a[i], g = B.gto[b].a[i], d = c - g;
      return `<td class="n">${pct(c)}${Math.abs(d) > 0.05 ? ` <span style="color:${d > 0 ? "#f2a33a" : "#8fb4ff"};font-size:11px">${d > 0 ? "▲" : "▼"}${Math.abs(d * 100).toFixed(0)}</span>` : ""}</td>`; }).join("")}</tr>`).join("") +
    `<tr><td colspan="${v.actions.length + 1}" class="muted" style="font-size:11.5px">▲▼ = change vs GTO at this node${v.isHero ? "" : " (their locked play vs what GTO would do)"}</td></tr>`;
  $("lab-diffs").innerHTML = v.isHero ? diffs(v, B).map((t) => `<li>${t}</li>`).join("") : `<li>This node is locked: the solver treats these frequencies (${profile.name}) as fixed and adjusts your play everywhere else.</li>`;
}

function diffs(v, B) {
  const out = [], aggr = v.actions.map((l, i) => (/^(bet|raise|all-in)/.test(l) ? i : -1)).filter((i) => i >= 0);
  const iFold = v.actions.indexOf("fold");
  for (const b of RIVER_BUCKETS) {
    if (!B.cur[b].w) continue;
    const ca = aggr.reduce((t, i) => t + B.cur[b].a[i], 0), ga = aggr.reduce((t, i) => t + B.gto[b].a[i], 0);
    if (ca > 0.1 && ga > 0.1 && aggr.length > 1) { // same aggression, different sizing
      const top = (arr) => aggr.reduce((bi, i) => (arr[i] > arr[bi] ? i : bi), aggr[0]);
      const tc = top(B.cur[b].a), tg = top(B.gto[b].a);
      if (tc !== tg) out.push(`<b>${b}</b> hands: size changes from <b>${v.actions[tg]}</b> to <b>${v.actions[tc]}</b>`);
    }
    if (Math.abs(ca - ga) > 0.1) out.push(`<b>${b}</b> hands: ${iFold >= 0 ? "raise" : "bet"} ${pct(ga)} → <b>${pct(ca)}</b>${b === "air" ? (ca < ga ? " (stop bluffing)" : " (bluff more)") : b === "strong" || b === "good" ? (ca > ga ? " (more value)" : " (trap / pot control)") : ""}`);
    if (iFold >= 0) { const cf = B.cur[b].a[iFold], gf = B.gto[b].a[iFold]; if (Math.abs(cf - gf) > 0.1) out.push(`<b>${b}</b> hands: fold ${pct(gf)} → <b>${pct(cf)}</b>${cf > gf ? " (they're not bluffing enough)" : " (they bluff too much)"}`); }
  }
  return out.length ? out : ["Exploit and GTO agree here: nothing to adjust at this node."];
}

function renderCrumbs() {
  const parts = [`<span class="crumb ${path.length ? "" : "cur"}" data-d="0">river start</span>`];
  let n = tree[0];
  path.forEach((a, d) => { parts.push(`<span class="dim">›</span><span class="crumb ${d === path.length - 1 ? "cur" : ""}" data-d="${d + 1}">${n.player === summary.hero ? "you" : "them"} <b>${n.actions[a]}</b></span>`); n = tree[n.children[a]]; });
  $("lab-crumbs").innerHTML = parts.join("");
  $("lab-crumbs").querySelectorAll(".crumb").forEach((c) => (c.onclick = () => { path = path.slice(0, +c.dataset.d); requestView(); }));
}
