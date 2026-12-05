// router + glue
import { ARCHETYPES } from "./core/bots.js";
import { mulberry32 } from "./core/holdem.js";
import { simulate } from "./core/sim.js";
import { PREFLOP_RANK } from "./core/strength.js";
import { initLab, labAutoRun, labWithYou } from "./lab.js";
import { initPlay, startIfIdle } from "./play.js";
import { initProfileControls, renderProfile } from "./profile.js";
import { initReview } from "./review.js";
import { $, LABELS, loadHands, saveHands, toast } from "./ui.js";

const grader = new Worker("worker.js", { type: "module" });
const labWorker = new Worker("worker.js", { type: "module" });

function route() {
  const v = (location.hash || "#home").slice(1);
  document.querySelectorAll(".view").forEach((el) => el.classList.toggle("on", el.id === "v-" + v));
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.v === v));
  if (v === "play") startIfIdle();
  if (v === "profile") renderProfile({ onExploitMe });
  if (v === "lab") labAutoRun();
  window.scrollTo(0, 0);
}
function onExploitMe(p) { location.hash = "#lab"; labWithYou(p); }

initPlay({ grader, changed: () => { $("handcount").textContent = loadHands().length; } });
initLab(labWorker);
initReview();
initProfileControls(() => renderProfile({ onExploitMe }));
document.querySelectorAll("[data-go]").forEach((el) => (el.onclick = () => (location.hash = "#" + el.dataset.go)));
window.addEventListener("hashchange", route);

// sample profile: 300 simulated hands of a TAG-ish player who folds too much, graded like real hands
async function loadDemo() {
  if (loadHands().length && !confirm("Replace your stored hands with 300 sample hands?")) return;
  const keys = Object.keys(ARCHETYPES);
  const recs = simulate("tag", keys, 300, mulberry32(2026));
  recs.forEach((r, i) => (r.id = i + 1));
  saveHands(recs);
  location.hash = "#profile";
  let done = 0;
  toast("Grading 300 sample hands against each opponent's exact range…", 4000);
  const onMsg = (e) => {
    if (e.data.type !== "graded") return;
    done++;
    if (done % 25 === 0 || done === recs.length) { renderProfile({ onExploitMe }); if (done < recs.length) toast(`graded ${done} / ${recs.length}`, 1500); }
    if (done === recs.length) { grader.removeEventListener("message", onMsg); toast("Sample profile ready: this is what you get after 300 hands."); }
  };
  grader.addEventListener("message", onMsg);
  for (const r of recs) grader.postMessage({ type: "grade", rec: r });
}
$("demo-load").onclick = loadDemo;
$("demo-load2").onclick = loadDemo;

// landing art: GTO vs exploit preflop grids side by side
function heroArt() {
  const cv = $("hero-art"), ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
  ctx.fillStyle = "#0b0f15"; ctx.fillRect(0, 0, W, H);
  const draw = (ox, title, fn) => {
    const cell = 40, gap = 3;
    ctx.fillStyle = "#e8eef5"; ctx.font = "700 26px Inter, system-ui"; ctx.fillText(title, ox, 52);
    for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) {
      const l = LABELS[r][c], rank = PREFLOP_RANK[l], [col, f] = fn(rank, l);
      const x = ox + c * (cell + gap), y = 78 + r * (cell + gap);
      ctx.fillStyle = "#151b24"; ctx.fillRect(x, y, cell, cell);
      ctx.fillStyle = col; ctx.fillRect(x, y, cell * f, cell);
      ctx.fillStyle = "#ffffffcc"; ctx.font = "700 11px Inter, system-ui"; ctx.fillText(l, x + 3, y + 13);
    }
  };
  draw(20, "Balanced: button opens 80%", (rk) => (rk < 0.8 ? ["#f2a33a", 1] : rk < 0.86 ? ["#f2a33a", (0.86 - rk) / 0.06] : ["#4c8dff", 1]));
  draw(615, "vs a Nit: open everything", (rk) => (rk < 0.98 ? ["#3fb950", 1] : ["#4c8dff", 1]));
  ctx.fillStyle = "#8a96a6"; ctx.font = "500 18px Inter, system-ui"; ctx.fillText("illustration: a Nit folds 70% of big blinds, so every steal prints", 20, H - 22);
}
heroArt();
route();
if (loadHands().length) $("handcount").textContent = loadHands().length;
