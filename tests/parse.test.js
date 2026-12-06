import test from "node:test";
import assert from "node:assert/strict";
import { EXAMPLE, parseHand } from "../web/src/core/parse.js";
import { grade } from "../web/src/core/reader.js";
import { ARCHETYPES } from "../web/src/core/bots.js";
import { cardStr } from "../web/src/core/cards.js";

test("parses the example and stops at the hero's pending decision", () => {
  const { rec, pending, state } = parseHand(EXAMPLE, { villain: "station" });
  assert.equal(pending, true);
  assert.deepEqual(rec.hole[0].map(cardStr), ["Qh", "Jh"]);
  assert.equal(rec.button, 1, "hero in the big blind");
  assert.equal(state.street, 3);
  assert.equal(rec.log.length, 10);
  assert.equal(rec.log.at(-1).type, "bet");
  assert.equal(rec.log.at(-1).to, 1200);
});

test("grades typed hands like played ones", () => {
  const { rec } = parseHand(EXAMPLE.replace(", ?", ", call"), { villain: "nit" });
  const g = grade(rec, ARCHETYPES.nit);
  const river = g.find((d) => d.street === 3 && d.kind === "facing");
  assert.ok(river && river.eq >= 0 && river.eq <= 1);
});

test("clear errors for bad input", () => {
  assert.throws(() => parseHand("pre: raise 2.5, call"), /where you are/);
  assert.throws(() => parseHand("hero BTN AhKd\nflop: check"), /needs its cards/);
  assert.throws(() => parseHand("hero BTN AhKd\npre: raise 2.5, check"), /can't check/);
  assert.throws(() => parseHand("hero BTN AhAh"), /twice/);
});
