import { useEffect, useReducer, useRef, useState } from "react";

/** Current location hash without the leading #, kept in sync with the address bar. */
export function useHashRoute(fallback: string) {
  const read = () => window.location.hash.replace(/^#/, "") || fallback;
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return [route, (r: string) => { window.location.hash = r; }] as const;
}

/** Re-render on demand: simulations live in refs and call this once per animation frame. */
export function useRerender() {
  return useReducer((x: number) => x + 1, 0)[1];
}

/** requestAnimationFrame loop that always calls the latest callback. Return false from it to stop. */
export function useRaf(cb: () => boolean | void, running: boolean) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const tick = () => { if (ref.current() !== false) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [running]);
}
