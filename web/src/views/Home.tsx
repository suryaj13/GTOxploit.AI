import SpotlightCard from "@/bits/SpotlightCard";
import { Button } from "@/components/base/buttons/button";
import { loadDemo } from "@/legacy/boot.js";
import { FlipDemo } from "@/views/FlipDemo";

const STEPS = [
  { go: "play", title: "Play 100 to 500 hands", body: "Heads-up no-limit hold'em at 100bb against a Nit, a Calling Station, a TAG reg, a Maniac and a balanced player. Rotate through them, or hide who you're playing and guess." },
  { go: "profile", title: "Get your strategy, derived", body: "VPIP, PFR, c-bet and fold-to-c-bet, preflop grids, and how you play each hand-strength bucket on every street. Which archetype you play like, and your leaks ranked in bb/100." },
  { go: "review", title: "Review hands from your game", body: "Type a hand from your Tuesday game, pick what kind of player they were, and get every decision graded plus the right play where you got stuck." },
  { go: "lab", title: "Node-lock the solver", body: "Lock any opponent's river strategy, by preset or by typing frequencies like in GTO Wizard, and solve for GTO against the maximum exploit. See what changes and what it's worth." },
];
const WHY = [
  ["500 hands of results is mostly luck.", "Heads-up swings are about ±22bb per hand, so after 500 hands your win rate is only known to within about ±200 bb/100."],
  ["Decisions are measurable now.", "Every bot is an explicit strategy, so after each action max-exploit computes the opponent's exact range by Bayes' rule, then your equity against it, the price you were getting, and how that range responds to a bet."],
  ["Leaks are repeated, costly decisions.", "Mistakes are grouped by street, type and opponent, and ranked by total cost. Frequency stats are compared against the reference player's measured stats."],
];

export function Home({ go }: { go: (id: string) => void }) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-4 sm:px-6">
      <div className="grid items-center gap-x-12 gap-y-8 py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-12">
        <div className="min-w-0">
          <h1 className="text-balance text-[clamp(32px,4.4vw,52px)] font-semibold leading-[1.05] tracking-[-0.03em]">Find out how you actually play, and how to beat everyone else.</h1>
          <p className="mt-4 max-w-[58ch] text-[17px] leading-relaxed text-text-secondary">Play heads-up against five player types. max-exploit reads your strategy from your hands, grades every decision against the opponent's <span className="text-text-primary">exact range</span>, and ranks your leaks by how many big blinds they cost. Then a solver <span className="text-text-primary">node-locks</span> any opponent, you included, to show the maximum-exploit line.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button onClick={() => go("play")}>Start playing</Button>
            <Button variant="secondary" onClick={() => loadDemo()}>See a sample profile (300 hands)</Button>
            <Button variant="secondary" onClick={() => go("lab")}>Open the Exploit Lab</Button>
          </div>
          <p className="mt-4 text-body-regular text-text-tertiary">Everything runs in your browser. No account, no server.</p>
        </div>
        <FlipDemo />
      </div>

      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.go}>
            <SpotlightCard className="h-full cursor-pointer !rounded-2xl !p-5" spotlightColor="rgba(126, 226, 184, 0.16)" onClick={() => go(s.go)}>
              <button className="block text-left" onClick={(e) => { e.stopPropagation(); go(s.go); }}>
                <span className="font-mono text-caption-1-regular text-emerald-300">step {i + 1}</span>
                <span className="mt-1 block text-headline-semibold">{s.title}</span>
              </button>
              <p className="mt-2 text-body-regular text-text-secondary">{s.body}</p>
            </SpotlightCard>
          </li>
        ))}
      </ol>

      <section className="mt-12 mb-8">
        <h2 className="text-title-1-semibold">Why grade decisions instead of results</h2>
        <div className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-3">
          {WHY.map(([t, b]) => <div key={t} className="border-t border-separator-border pt-3"><h3 className="text-headline-semibold">{t}</h3><p className="mt-1.5 text-body-regular text-text-secondary">{b}</p></div>)}
        </div>
      </section>
    </div>
  );
}
