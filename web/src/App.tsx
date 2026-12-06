import { useEffect, useState } from "react";
import { Counter } from "@/components/base/badges/counter";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { boot, onRoute } from "@/legacy/boot.js";
import labHtml from "@/legacy/lab.html?raw";
import playHtml from "@/legacy/play.html?raw";
import profileHtml from "@/legacy/profile.html?raw";
import reviewHtml from "@/legacy/review.html?raw";
import { Home } from "@/views/Home";

const PAGES = [
  { id: "home", label: "Home" }, { id: "play", label: "Play" }, { id: "profile", label: "My profile" },
  { id: "review", label: "Review a hand" }, { id: "lab", label: "Exploit Lab" },
];
// The four tool views keep their original controllers (src/legacy). Their markup is mounted once,
// as constant HTML, so React never re-renders inside it.
const TOOLS = [["play", { __html: playHtml }], ["profile", { __html: profileHtml }], ["review", { __html: reviewHtml }], ["lab", { __html: labHtml }]] as const;
const read = () => { const h = window.location.hash.replace(/^#/, ""); return PAGES.some((p) => p.id === h) ? h : "home"; };

export function App() {
  const [page, setPage] = useState(read);
  const [hands, setHands] = useState(0);
  useEffect(() => {
    boot({ hands: setHands });
    const on = () => setPage(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { onRoute(page); window.scrollTo(0, 0); }, [page]);
  const go = (id: string) => { window.location.hash = id; };

  return (
    <div className="min-h-screen overflow-x-clip bg-background-full text-text-primary">
      <nav className="sticky top-0 z-20 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-separator-border bg-background-full/90 px-4 py-3 backdrop-blur sm:px-6">
        <a href="#home" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-950 text-emerald-300 ring-1 ring-inset ring-emerald-700" aria-hidden>♣</span>
          max-exploit
        </a>
        <div className="order-last min-w-0 basis-full overflow-x-auto [scrollbar-width:none] sm:order-none sm:basis-auto">
          <PillTabList aria-label="Views" className="flex-nowrap whitespace-nowrap">
            {PAGES.map((p) => (
              <PillTab key={p.id} variant="gray" isSelected={page === p.id} onSelect={() => go(p.id)}>
                {p.label}{p.id === "profile" && hands > 0 && <Counter color="primary" className="ml-1.5">{hands}</Counter>}
              </PillTab>
            ))}
          </PillTabList>
        </div>
        <div className="ml-auto hidden gap-4 text-body-regular md:flex">
          <a className="text-text-secondary hover:text-text-primary" href="https://github.com/suryaj13/max-exploit#how-it-works">How it works</a>
          <a className="text-text-secondary hover:text-text-primary" href="https://github.com/suryaj13/max-exploit">GitHub</a>
        </div>
      </nav>

      {page === "home" && <Home go={go} />}
      <main className="legacy px-3 pb-10 pt-4 sm:px-6">
        {TOOLS.map(([id, html]) => <section key={id} id={`v-${id}`} hidden={page !== id} dangerouslySetInnerHTML={html} />)}
        <div className="toast" id="toast" role="status" />
      </main>

      <footer className="flex flex-wrap gap-x-6 gap-y-1.5 border-t border-separator-border px-4 py-5 text-body-regular text-text-secondary sm:px-6">
        <span className="mr-auto">Built by <a className="text-text-primary underline-offset-2 hover:underline" href="https://github.com/suryaj13">Surya Jagarlamudi</a>. Everything runs in your browser; your hands stay on this device.</span>
        <a className="hover:text-text-primary" href="https://suryaj13.github.io/nano-solver/">nano-solver</a>
        <a className="hover:text-text-primary" href="https://suryaj13.github.io/nano-infer/">nano-infer</a>
        <a className="hover:text-text-primary" href="https://suryaj13.github.io/rag-eval-engine/">rag-eval-engine</a>
      </footer>
    </div>
  );
}
