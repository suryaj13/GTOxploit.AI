import { useEffect, useMemo, useState } from "react";
import SplitFlapText from "@/bits/SplitFlapText";
import { SlidingNumber } from "@/animate/sliding-number";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { ARCHETYPES } from "@/core/bots.js";
import { COMBOS, gridLabel } from "@/core/cards.js";
import { EXAMPLE, parseHand } from "@/core/parse.js";
import { grade, posterior } from "@/core/reader.js";
import { LABELS } from "@/legacy/ui.js";

const ORDER = ["nit", "station", "tag", "maniac", "balanced"] as const;
type Villain = (typeof ORDER)[number];
type Result = { eq: number; need: number; evCall: number; grid: Map<string, number> };

/** Grade the example river decision against one opponent type: exact equity vs their Bayes-updated range. */
function solve(villain: Villain): Result {
  const parsed = parseHand(EXAMPLE, { villain }), s = parsed.state, prof = ARCHETYPES[villain];
  const rec = { ...parsed.rec, log: [...parsed.rec.log, { street: s.street, seat: parsed.rec.heroSeat, type: "call", to: s.bet[1 - s.toAct] }] };
  const d = grade(rec, prof).find((x: any) => x.i === rec.log.length - 1);
  const w = posterior(rec, 1 - rec.heroSeat, prof, rec.log.length - 1, [...rec.hole[rec.heroSeat], ...rec.deck.slice(4, 9)]);
  const cls = new Map<string, number>();
  for (let i = 0; i < COMBOS.length; i++) if (w[i]) { const l = gridLabel(i); cls.set(l, (cls.get(l) || 0) + w[i]); }
  let max = 0;
  for (const [l, v] of cls) { const per = v / (l.length === 2 ? 6 : l[2] === "s" ? 4 : 12); cls.set(l, per); max = Math.max(max, per); }
  for (const [l, v] of cls) cls.set(l, v / (max || 1));
  return { eq: d.eq, need: d.need, evCall: d.evCall / 100, grid: cls };
}

function Card({ c }: { c: string }) {
  const red = c[1] === "h" || c[1] === "d";
  return (
    <span className={`inline-flex h-11 w-8 flex-col items-center justify-center rounded-md bg-white text-[15px] font-bold leading-none shadow ${red ? "text-rose-600" : "text-neutral-900"}`}>
      {c[0] === "T" ? "10" : c[0]}<span className="mt-0.5 text-[13px]">{{ h: "♥", d: "♦", c: "♣", s: "♠" }[c[1]]}</span>
    </span>
  );
}

export function FlipDemo() {
  const [villain, setVillain] = useState<Villain>("station");
  const [results, setResults] = useState<Partial<Record<Villain, Result>>>({});
  useEffect(() => {
    // ~0.2s each; do the selected one first, then the rest between frames
    let live = true;
    const queue = [villain, ...ORDER.filter((v) => v !== villain)];
    const next = () => {
      const v = queue.shift();
      if (!v || !live) return;
      setResults((r) => (r[v] ? r : { ...r, [v]: solve(v) }));
      setTimeout(next, 30);
    };
    setTimeout(next, 60);
    return () => { live = false; };
  }, []);
  const r = results[villain], prof = ARCHETYPES[villain];
  const call = r ? r.evCall > 0 : false;
  const cells = useMemo(() => LABELS.flat(), []);

  return (
    <div className="min-w-0 rounded-3xl border border-separator-border bg-background-secondary-default p-5 sm:p-6">
      <p className="text-headline-semibold">Same hand, same river bet. The right play depends on who made it.</p>
      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div><div className="mb-1.5 text-caption-1-regular text-text-secondary">you hold</div><div className="flex gap-1"><Card c="Qh" /><Card c="Jh" /></div></div>
        <div><div className="mb-1.5 text-caption-1-regular text-text-secondary">board</div><div className="flex gap-1">{["Qs", "8d", "4c", "2h", "8s"].map((c) => <Card key={c} c={c} />)}</div></div>
        <div className="text-body-regular text-text-secondary">They bet <b className="font-mono font-medium text-text-primary">12bb</b> into 15.2bb.</div>
      </div>

      <div className="mt-5 text-caption-1-regular text-text-secondary">the bettor is a</div>
      <div className="mt-1.5 max-w-full overflow-x-auto [scrollbar-width:none]">
        <SegmentedControl aria-label="Opponent type" selectedKeys={[villain]} onSelectionChange={(k) => setVillain([...k][0] as Villain)}>
          {ORDER.map((v) => <SegmentedControlItem key={v} id={v} className="whitespace-nowrap">{ARCHETYPES[v].name}</SegmentedControlItem>)}
        </SegmentedControl>
      </div>
      <p className="mt-1.5 text-caption-1-regular text-text-secondary">{prof.tag}: {prof.blurb}</p>

      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_190px] [&>*]:min-w-0">
        <div aria-live="polite">
          <div aria-label={r ? (call ? "call" : "fold") : "working"}>
            <SplitFlapText text={r ? (call ? "CALL" : "FOLD") : "    "} padTo={4} fontSize={44} gap={4} tileRadius={6} flipDuration={0.3} stagger={0.05} flipsPerChar={2} intro={false}
              tileColor="#0d0d0d" textColor={call ? "#7ee2b8" : "#8fb4ff"} />
          </div>
          <div className="mt-4 text-body-regular text-text-secondary">your equity against their range</div>
          <div className="tnum flex items-baseline gap-2 font-mono text-[30px] font-medium leading-tight">
            {r ? <><SlidingNumber number={+(r.eq * 100).toFixed(1)} decimalPlaces={1} />%</> : "…"}
            {r && <span className="font-sans text-body-regular text-text-secondary">you need {(r.need * 100).toFixed(1)}%</span>}
          </div>
          <div className="relative mt-2 h-2.5 rounded-full bg-neutral-800">
            <i className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500" style={{ width: `${r ? r.eq * 100 : 0}%`, background: call ? "#7ee2b8" : "#8fb4ff" }} />
            {r && <i className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: `${r.need * 100}%` }} title="break-even" />}
          </div>
          {r && <p className="mt-3 text-body-regular text-text-secondary">Calling is worth <b className="font-mono font-medium text-text-primary">{r.evCall >= 0 ? "+" : ""}{r.evCall.toFixed(2)}bb</b> compared with folding.</p>}
        </div>
        <div className="max-w-[240px]">
          <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-px" role="img" aria-label={`a ${prof.name}'s range after betting the river`}>
            {cells.map((l) => { const v = r?.grid.get(l) || 0; return <i key={l} className="aspect-square rounded-[2px]" style={{ background: v > 0.01 ? `rgba(242,163,58,${(0.15 + 0.85 * v).toFixed(2)})` : "#1f1f1f" }} title={l} />; })}
          </div>
          <div className="mt-1.5 text-caption-1-regular text-text-secondary">their range at this point, AA top left</div>
        </div>
      </div>
    </div>
  );
}
