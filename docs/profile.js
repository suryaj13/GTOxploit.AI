// My profile: derived strategy, archetype match, leaks, grids, exploit preview, share card.
import { ARCHETYPES } from "./core/bots.js";
import { BB } from "./core/holdem.js";
import { REFERENCE } from "./core/reference-stats.js";
import { BUCKETS, classify, leaks, profile } from "./core/stats.js";
import { $, LABELS, loadHands, pct, saveHands, signed, stackFill, toast } from "./ui.js";

let cached = null;
export function currentProfile() { return cached; }

const STATS = [
  ["vpip", "VPIP", "how often you put money in preflop"],
  ["pfr", "PFR", "how often you raise preflop"],
  ["sbOpen", "Button open", "raise first in from the button"],
  ["bbFoldVsOpen", "BB fold vs raise", "folding the big blind to an open"],
  ["bb3bet", "BB 3-bet", "re-raising from the big blind"],
  ["foldVs3bet", "Fold to 3-bet", "giving up after you opened"],
  ["cbet", "Flop c-bet", "betting the flop as the preflop raiser"],
  ["foldToCbet", "Fold to c-bet", "folding to a flop c-bet"],
  ["wtsd", "Went to showdown", "of hands that saw a flop"],
  ["wsd", "Won at showdown", "of showdowns"],
  ["af", "Aggression", "(bets + raises) / calls postflop"],
  ["riverBluffShare", "River bluff share", "of your river bets that are air"],
];

export function renderProfile({ onExploitMe } = {}) {
  const hands = loadHands();
  $("handcount").textContent = hands.length;
  const empty = hands.length < 20;
  $("profile-empty").style.display = empty ? "block" : "none";
  $("profile-body").style.display = empty ? "none" : "block";
  if (empty) { cached = null; return; }
  const P = profile(hands), S = P.stats;
  const match = classify(S, REFERENCE), L = leaks(hands, S, REFERENCE);
  cached = { P, match, L };
  $("p-sample").innerHTML = `<span class="pill ${hands.length < 100 ? "warn" : ""}">${hands.length} hands${hands.length < 100 ? " · early read" : ""}</span>`;

  // archetype
  const top = match[0], a = ARCHETYPES[top.key];
  $("p-arch").innerHTML = `<svg class="ring" viewBox="0 0 110 110"><circle cx="55" cy="55" r="46" fill="none" stroke="#1b222c" stroke-width="10"/><circle cx="55" cy="55" r="46" fill="none" stroke="${a.color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(top.match * 289).toFixed(1)} 289" transform="rotate(-90 55 55)"/><text x="55" y="61" text-anchor="middle" fill="#e8eef5" font-size="22" font-weight="800" font-family="ui-monospace,monospace">${Math.round(top.match * 100)}%</text></svg>
    <div><div class="big" style="color:${a.color}">${a.name}</div><div class="muted">${a.tag} · ${a.blurb}</div>
    <div style="margin-top:8px;font-size:12.5px">${match.slice(1, 3).map((m) => `<span class="pill blue" style="margin-right:6px">${ARCHETYPES[m.key].name} ${Math.round(m.match * 100)}%</span>`).join("")}</div>
    <div class="muted" style="margin-top:8px;font-size:12px">How others beat this style: ${a.exploit[0]}.</div></div>`;

  // by villain
  $("p-byvil").innerHTML = `<table class="t"><tr><th>opponent</th><th style="text-align:right">hands</th><th style="text-align:right">net</th><th style="text-align:right">bb/100</th><th style="text-align:right">mistakes</th></tr>${Object.entries(P.byVillain).sort((x, y) => y[1].hands - x[1].hands).map(([k, v]) => {
    const recs = hands.filter((h) => h.villain === k), xs = recs.map((h) => h.result[h.heroSeat] / BB), m = xs.reduce((s, x) => s + x, 0) / xs.length;
    const se = xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1) / xs.length) * 100 : 0;
    const mk = recs.flatMap((h) => (h.grades || []).filter((d) => d.mistake)).length;
    return `<tr><td><span style="color:${ARCHETYPES[k].color}">●</span> ${ARCHETYPES[k].name}</td><td class="n">${v.hands}</td><td class="n" style="color:${v.net >= 0 ? "var(--mint)" : "var(--red)"}">${signed(v.net / BB, 1)}</td><td class="n">${signed(v.bb100, 0)} <span class="dim">± ${se.toFixed(0)}</span></td><td class="n">${mk}</td></tr>`;
  }).join("")}</table>`;

  // stat tiles with meters
  const ref = REFERENCE.balanced, tag = REFERENCE.tag;
  $("p-stats").innerHTML = STATS.map(([k, name, help]) => {
    const v = S[k], r = ref[k], t = tag[k];
    const isAF = k === "af", scale = (x) => (x == null ? null : isAF ? Math.min(1, (x === Infinity ? 6 : x) / 6) : x);
    const val = v == null ? "–" : isAF ? (v === Infinity ? "∞" : v.toFixed(2)) : pct(v);
    const lo = Math.min(scale(r), scale(t)), hi = Math.max(scale(r), scale(t));
    return `<div class="tile" title="${help}"><div class="k">${name}</div><div class="v">${val}</div><div class="ref">ref ${isAF ? r.toFixed(2) : pct(r)}</div>
      <div class="meter"><div class="band" style="left:${lo * 100}%;width:${Math.max(1, (hi - lo) * 100)}%"></div><div class="refm" style="left:${scale(r) * 100}%"></div>${v == null ? "" : `<div class="you" style="left:calc(${scale(v) * 100}% - 1px)"></div>`}</div></div>`;
  }).join("");

  // leaks
  const STREET = ["preflop", "flop", "turn", "river"];
  $("p-leaks").innerHTML = L.ev.length ? L.ev.slice(0, 6).map((x, i) => `<div class="leak"><div class="rank">${i + 1}</div><div><div class="ttl">${cap(x.type)} on the ${STREET[x.street]} vs ${ARCHETYPES[x.villain].name}</div><div class="sub">${x.n} time${x.n > 1 ? "s" : ""} · ${leakAdvice(x)}</div></div><div class="cost">−${x.bb100.toFixed(1)}<div class="dim" style="font-size:10.5px;font-weight:500">bb/100</div></div></div>`).join("")
    : `<div class="empty">No graded mistakes yet${hands.some((h) => !h.grades) ? " (still grading)" : ""}.</div>`;
  $("p-freq").innerHTML = L.freq.length ? L.freq.slice(0, 6).map((f) => `<div class="leak"><div class="rank">${f.diff > 0 ? "↑" : "↓"}</div><div><div class="ttl">${f.label}: ${pct(f.value)} <span class="dim">(ref ${pct(f.ref)})</span></div><div class="sub">${f.advice} · n=${f.sample}</div></div><div class="cost" style="color:var(--orange)">${f.diff > 0 ? "+" : ""}${(f.diff * 100).toFixed(0)}<div class="dim" style="font-size:10.5px;font-weight:500">pts</div></div></div>`).join("")
    : `<div class="empty">Nothing far from the reference yet.</div>`;

  drawGrid("p-grid-sb", P.grid, "SB", ["raise", "call", "fold"]);
  drawGrid("p-grid-bb", P.grid, "BB", ["raise", "call", "fold"]);
  renderTable(P.table);
  renderExploit(P.table, onExploitMe);
  drawShare(S, top, hands.length, L);
}

const cap = (t) => t[0].toUpperCase() + t.slice(1);
function leakAdvice(x) {
  const p = ARCHETYPES[x.villain];
  if (x.type === "overfold") return `you fold hands that beat enough of their range. ${cap(p.exploit[0])}?`;
  if (x.type === "overcall") return `their range is stronger than the price you paid`;
  if (x.type === "missed value") return `you checked hands their range would pay off`;
  if (x.type === "missed bluff") return `they fold often enough here that betting wins`;
  if (x.type.startsWith("bluff")) return `a ${p.name} doesn't fold enough for this`;
  return `you bet into a range that's ahead`;
}

function drawGrid(id, grid, seat, keys) {
  let html = "";
  const colors = { raise: "#f2a33a", call: "#3fb950", fold: "#4c8dff", check: "#3fb950" };
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) {
    const l = LABELS[r][c], g = grid[`${seat}:${l}`];
    if (!g) { html += `<div class="c out"><b>${l}</b></div>`; continue; }
    const parts = keys.map((k) => [colors[k], ((g[k] || 0) + (k === "call" ? g.check || 0 : 0)) / g.n]);
    html += `<div class="c" title="${l}: ${g.n} hand${g.n > 1 ? "s" : ""}"><i style="background:${stackFill(parts)};opacity:${Math.min(1, 0.45 + g.n * 0.18)}"></i><b>${l}</b></div>`;
  }
  $(id).innerHTML = html;
}

function renderTable(table) {
  const STREET = ["", "Flop", "Turn", "River"];
  const heat = (x, col) => `background:rgba(${col},${(0.12 + 0.6 * x).toFixed(2)})`;
  let html = `<table class="t"><tr><th>street</th><th>spot</th>${BUCKETS.map((b) => `<th style="text-align:center">${b}</th>`).join("")}</tr>`;
  for (const st of [1, 2, 3]) for (const sit of ["open", "facing"]) {
    const row = table[st]?.[sit] || {};
    html += `<tr><td>${STREET[st]}</td><td class="muted">${sit === "open" ? "can bet" : "facing a bet"}</td>${BUCKETS.map((b) => {
      const t = row[b]; if (!t || !t.n) return `<td class="heat dim">–</td>`;
      if (sit === "open") { const f = (t.bet + t.raise) / t.n; return `<td class="heat" style="${heat(f, "242,163,58")}">bet ${pct(f)}<br><span class="dim">n=${t.n}</span></td>`; }
      const f = t.fold / t.n, r = t.raise / t.n;
      return `<td class="heat" style="${heat(f, "76,141,255")}">fold ${pct(f)}${r > 0.02 ? ` · raise ${pct(r)}` : ""}<br><span class="dim">n=${t.n}</span></td>`;
    }).join("")}</tr>`;
  }
  $("p-table").innerHTML = html + `</table><div class="muted" style="font-size:12px;margin-top:6px">strong = top 15% of hands on the board, medium = top 15–40%, draw = flush / straight draws, air = everything else. On the river, draws count as air.</div>`;
}

// derive a river node-lock profile from how you actually play the river
export function riverProfileFromTable(table) {
  const r = table[3] || {}, open = r.open || {}, face = r.facing || {};
  const get = (b, sit) => (sit === "open" ? open[b] : face[b]);
  const def = { strong: [0.8, 0.05, 0.75, 0.2], medium: [0.4, 0.3, 0.7, 0], air: [0.2, 0.85, 0.15, 0] };
  const make = (b) => {
    const o = get(b, "open"), f = get(b, "facing"), d = def[b];
    return {
      bet: o && o.n >= 2 ? (o.bet + o.raise) / o.n : d[0],
      fold: f && f.n >= 2 ? f.fold / f.n : d[1], call: f && f.n >= 2 ? f.call / f.n : d[2], raise: f && f.n >= 2 ? f.raise / f.n : d[3],
      n: (o?.n || 0) + (f?.n || 0),
    };
  };
  const strong = make("strong"), good = make("medium"), air = make("air");
  const weak = { bet: (good.bet + air.bet) / 2, fold: (good.fold + air.fold) / 2, call: (good.call + air.call) / 2, raise: 0, n: 0 };
  return { name: "You (your river play)", sizing: "mixed", strong, good, weak, air, river: (open.strong?.n || 0) + (open.medium?.n || 0) + (open.air?.n || 0) + (face.strong?.n || 0) + (face.medium?.n || 0) + (face.air?.n || 0) };
}

function renderExploit(table, onExploitMe) {
  const p = riverProfileFromTable(table);
  if (p.river < 6) { $("p-exploit").innerHTML = `<span class="muted">Only ${p.river} river decisions so far. Play more hands that reach the river and the solver can lock your river strategy.</span>`; return; }
  const lines = [];
  if (p.air.bet < 0.12) lines.push(`You almost never bluff the river (${pct(p.air.bet)} with air). A solver <b>folds its bluff-catchers</b> to your bets.`);
  if (p.air.bet > 0.45) lines.push(`You bluff a lot of air on the river (${pct(p.air.bet)}). A solver <b>calls down lighter</b>.`);
  if (p.good.fold > 0.45) lines.push(`You fold medium hands to river bets ${pct(p.good.fold)} of the time. A solver <b>bluffs you more</b>.`);
  if (p.good.fold < 0.15) lines.push(`You almost never fold medium hands on the river. A solver <b>stops bluffing you and value-bets thinner</b>.`);
  if (p.strong.bet < 0.6) lines.push(`You check strong hands on the river ${pct(1 - p.strong.bet)} of the time, which caps your betting range.`);
  if (!lines.length) lines.push("No single river frequency stands out on its own. The solver finds the combined exploit across all of them.");
  $("p-exploit").innerHTML = `<ul class="diffs">${lines.map((l) => `<li>${l}</li>`).join("")}</ul><button class="btn go" id="p-runlab" style="margin-top:10px">Solve the exact exploit vs you →</button>`;
  $("p-runlab").onclick = () => onExploitMe?.(p);
  $("p-tolab").onclick = (e) => { e.preventDefault(); onExploitMe?.(p); };
}

function drawShare(S, top, n, L) {
  const cv = $("share"), ctx = cv.getContext("2d"), a = ARCHETYPES[top.key];
  const g = ctx.createLinearGradient(0, 0, 1200, 630); g.addColorStop(0, "#0b2a20"); g.addColorStop(1, "#090c11");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#7ee2b8"; ctx.font = "700 30px Inter, system-ui, sans-serif"; ctx.fillText("GTOxploit", 64, 84);
  ctx.fillStyle = "#8a96a6"; ctx.font = "500 26px Inter, system-ui, sans-serif"; ctx.fillText(`after ${n} hands, I play like a`, 64, 170);
  ctx.fillStyle = a.color; ctx.font = "800 92px Inter, system-ui, sans-serif"; ctx.fillText(a.name, 60, 270);
  ctx.fillStyle = "#c7d0db"; ctx.font = "500 26px Inter, system-ui, sans-serif"; ctx.fillText(`${a.tag} · ${Math.round(top.match * 100)}% match`, 64, 318);
  const tiles = [["VPIP", pct(S.vpip)], ["PFR", pct(S.pfr)], ["Fold to c-bet", pct(S.foldToCbet)], ["Showdown", pct(S.wtsd)]];
  tiles.forEach(([k, v], i) => {
    const x = 64 + i * 270, y = 380;
    ctx.fillStyle = "#0b0f15cc"; roundRect(ctx, x, y, 250, 110, 16); ctx.fill();
    ctx.fillStyle = "#8a96a6"; ctx.font = "600 20px Inter, system-ui, sans-serif"; ctx.fillText(k.toUpperCase(), x + 20, y + 38);
    ctx.fillStyle = "#e8eef5"; ctx.font = "700 44px ui-monospace, Menlo, monospace"; ctx.fillText(v, x + 20, y + 90);
  });
  const leak = L.ev[0] ? `biggest leak: ${L.ev[0].type} on the ${["preflop", "flop", "turn", "river"][L.ev[0].street]} vs ${ARCHETYPES[L.ev[0].villain].name}s` : L.freq[0] ? `biggest leak: ${L.freq[0].label.toLowerCase()}` : "";
  ctx.fillStyle = "#ffd479"; ctx.font = "600 24px Inter, system-ui, sans-serif"; ctx.fillText(leak, 64, 560);
  ctx.fillStyle = "#5b6676"; ctx.font = "500 20px ui-monospace, Menlo, monospace"; ctx.fillText("suryaj13.github.io/GTOxploit.AI", 64, 600);
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export function initProfileControls(refresh) {
  $("share-dl").onclick = () => { const a = document.createElement("a"); a.download = "gtoxploit-profile.png"; a.href = $("share").toDataURL("image/png"); a.click(); };
  $("export").onclick = () => { const a = document.createElement("a"); a.download = "gtoxploit-hands.json"; a.href = URL.createObjectURL(new Blob([JSON.stringify(loadHands())], { type: "application/json" })); a.click(); };
  $("import").onchange = async (e) => {
    try { const h = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(h)) throw new Error("not a hand list"); saveHands(h); toast(`Imported ${h.length} hands`); refresh(); }
    catch (err) { toast("Import failed: " + err.message); }
  };
  $("clear").onclick = () => { if (confirm("Delete all stored hands on this device?")) { saveHands([]); refresh(); } };
}
