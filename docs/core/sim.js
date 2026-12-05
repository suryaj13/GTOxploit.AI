// bot-vs-bot hands in the same record format the app stores for human hands
import { ARCHETYPES, botAct } from "./bots.js";
import { act, newHand, shuffled } from "./holdem.js";

export function record(s, { heroSeat, villain, id }) {
  return { id, ts: Date.now(), villain, heroSeat, button: s.button, start: s.start, deck: s.deck.slice(0, 9), hole: s.hole,
    log: s.log.map(({ street, seat, type, to }) => ({ street, seat, type, to })), result: s.result, showdown: !!s.showdown };
}

export function simulate(heroKey, villainKeys, n, rng) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const villain = villainKeys[i % villainKeys.length];
    const s = newHand({ button: i % 2, deck: shuffled(rng), id: i });
    while (!s.done) act(s, botAct(s, ARCHETYPES[s.toAct === 0 ? heroKey : villain], rng));
    out.push(record(s, { heroSeat: 0, villain, id: i }));
  }
  return out;
}
