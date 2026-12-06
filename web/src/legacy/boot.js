// Glue between the React shell and the four tool views (play, profile, review, lab).
// Those views are driven by the controllers in this folder, which render into the markup in
// *.html; React mounts that markup once and then leaves it alone.
import { ARCHETYPES } from "../core/bots.js";
import { mulberry32 } from "../core/holdem.js";
import { simulate } from "../core/sim.js";
import { initLab, labAutoRun, labWithYou } from "./lab.js";
import { initPlay, startIfIdle } from "./play.js";
import { initProfileControls, renderProfile } from "./profile.js";
import { initReview } from "./review.js";
import { $, loadHands, saveHands, toast } from "./ui.js";

let grader = null, onHands = () => {};
const makeWorker = () => new Worker(new URL("./worker.js", import.meta.url), { type: "module" });

function onExploitMe(p) { location.hash = "#lab"; labWithYou(p); }
const refreshProfile = () => { renderProfile({ onExploitMe }); onHands(loadHands().length); };

/** Call once, after the four views' markup is in the document. */
export function boot({ hands }) {
  onHands = hands;
  grader = makeWorker();
  initPlay({ grader, changed: () => onHands(loadHands().length) });
  initLab(makeWorker());
  initReview();
  initProfileControls(refreshProfile);
  $("demo-load2").onclick = loadDemo;
  onHands(loadHands().length);
}

/** Called whenever the visible view changes. */
export function onRoute(v) {
  if (v === "play") startIfIdle();
  if (v === "profile") refreshProfile();
  if (v === "lab") labAutoRun();
}

// sample profile: 300 simulated hands of a TAG-ish player who folds too much, graded like real hands
export function loadDemo() {
  if (loadHands().length && !confirm("Replace your stored hands with 300 sample hands?")) return;
  const recs = simulate("tag", Object.keys(ARCHETYPES), 300, mulberry32(2026));
  recs.forEach((r, i) => (r.id = i + 1));
  saveHands(recs);
  location.hash = "#profile";
  refreshProfile();
  let done = 0;
  toast("Grading 300 sample hands against each opponent's exact range…", 4000);
  const onMsg = (e) => {
    if (e.data.type !== "graded") return;
    done++;
    if (done % 25 === 0 || done === recs.length) { refreshProfile(); if (done < recs.length) toast(`graded ${done} / ${recs.length}`, 1500); }
    if (done === recs.length) { grader.removeEventListener("message", onMsg); toast("Sample profile ready: this is what you get after 300 hands."); }
  };
  grader.addEventListener("message", onMsg);
  for (const r of recs) grader.postMessage({ type: "grade", rec: r });
}
