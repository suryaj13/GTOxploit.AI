import assert from "node:assert/strict";
import { test } from "node:test";
import { COMBOS, card, categoryOf, evaluate, gridLabel, parseBoard } from "../web/src/core/cards.js";
import { countCombos, parseRange } from "../web/src/core/range.js";
import { Solver } from "../web/src/core/solver.js";
import { DECISION, buildTree, treeStats } from "../web/src/core/tree.js";

const ev = (s) => evaluate(s.split(" ").map(card));

test("hand categories and ordering", () => {
  assert.equal(categoryOf(ev("Ah Kh Qh Jh Th 2c 3d")), "straight flush");
  assert.equal(categoryOf(ev("5d 4d 3d 2d Ad Kc Kh")), "straight flush");
  assert.equal(categoryOf(ev("Ks Kh Kd 2c 2h 2s 8d")), "full house");
  assert.equal(categoryOf(ev("Ac 2d 3h 4s 5c Kd Qh")), "straight");
  assert.equal(categoryOf(ev("7c 7d 9h 9s 2c 2d Kh")), "two pair");
  assert.ok(ev("7c 7d 9h 9s Ac 2d 3h") > ev("7c 7d 9h 9s Kc 2d 3h"));
  assert.ok(ev("6c 7d 8h 9s Tc 2d 3h") > ev("Ac 2d 3h 4s 5c Kd Qh"));
});

test("evaluator matches best-of-five brute force", () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const choose5 = (a) => {
    const out = [];
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) out.push(a.filter((_, k) => k !== i && k !== j));
    return out;
  };
  for (let n = 0; n < 400; n++) {
    const deck = [...Array(52).keys()];
    for (let i = 0; i < 7; i++) { const j = i + Math.floor(rnd() * (52 - i)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const h = deck.slice(0, 7);
    assert.equal(evaluate(h), Math.max(...choose5(h).map(evaluate)));
  }
});

test("range notation", () => {
  assert.equal(countCombos(parseRange("AA")), 6);
  assert.equal(countCombos(parseRange("AKs")), 4);
  assert.equal(countCombos(parseRange("AKo")), 12);
  assert.equal(countCombos(parseRange("AK")), 16);
  assert.equal(countCombos(parseRange("TT+")), 30);
  assert.equal(countCombos(parseRange("A2s+")), 48);
  assert.equal(countCombos(parseRange("T9s-T6s")), 16);
  assert.equal(countCombos(parseRange("99-77")), 18);
  assert.equal(countCombos(parseRange("AsKs, QhQd")), 2);
  const w = parseRange("AA:0.5,KK");
  assert.equal(Math.max(...w), 1);
  assert.equal(w.filter((x) => x === 0.5).length, 6);
  assert.equal(gridLabel(COMBOS.findIndex(([a, b]) => a === card("Ks") && b === card("As")) ), "AKs");
});

function spot(boardText, oop, ip, cfg) {
  const board = parseBoard(boardText);
  const tree = buildTree(cfg);
  return { board, tree, ranges: [parseRange(oop), parseRange(ip)] };
}

test("O(n) sweep terminals equal the O(n^2) reference", () => {
  const s = spot("Ks9s7h3d2c", "22+,A2s+,K9o+,QTs+,JTs,T9s,98s", "55+,A8s+,KTo+,QJs,JTs", { pot: 10, stack: 50, oopBets: [0.5], ipBets: [0.75], raises: [1], maxRaises: 1 });
  const fast = new Solver(s), slow = new Solver({ ...s, naiveTerminals: true });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const opp = Float64Array.from(fast.p[1].weight, () => rnd());
  const showdown = s.tree.nodes.find((n) => n.type === 2), fold = s.tree.nodes.find((n) => n.type === 1);
  for (const [a, b] of [[fast.showdownValues(0, showdown, opp), slow.showdownValues(0, showdown, opp)],
                        [fast.foldValues(0, fold, opp), slow.foldValues(0, fold, opp)]]) {
    for (let h = 0; h < a.length; h++) assert.ok(Math.abs(a[h] - b[h]) < 1e-9, `hand ${h}: ${a[h]} vs ${b[h]}`);
  }
});

test("rediscovers the textbook polarized-river equilibrium", () => {
  // OOP: nuts (AA) or air (JT); IP: only bluff-catchers (KQ). OOP may check or bet the pot.
  // Theory: OOP bets all value and bluffs so bluffs are 1/3 of bets; IP calls 50%.
  const s = spot("Ks9s7h3d2c", "AA,JT", "KQ", { pot: 10, stack: 100, oopBets: [1.0], ipBets: [], raises: [], maxRaises: 0, allIn: false });
  const solver = new Solver({ ...s, algorithm: "dcfr" });
  solver.solve({ iterations: 3000, target: 0.01, every: 100 });
  const root = solver.inspect([]);
  const bet = root.actions.findIndex((a) => a.startsWith("bet"));
  const isAA = (h) => gridLabel(h.combo) === "AA";
  const valueBet = root.hands.filter(isAA).reduce((s, h) => s + h.strategy[bet], 0) / root.hands.filter(isAA).length;
  const air = root.hands.filter((h) => !isAA(h));
  const bluffCombos = air.reduce((s, h) => s + h.strategy[bet], 0);
  const valueCombos = root.hands.filter(isAA).length * valueBet;
  assert.ok(valueBet > 0.98, `value bets ${valueBet}`);
  assert.ok(Math.abs(bluffCombos / (bluffCombos + valueCombos) - 1 / 3) < 0.02, `bluff share ${bluffCombos / (bluffCombos + valueCombos)}`);
  const facing = solver.inspect([bet]);
  const call = facing.actions.findIndex((a) => a.startsWith("call"));
  assert.ok(Math.abs(facing.freq[call] - 0.5) < 0.03, `call freq ${facing.freq[call]}`);
  assert.ok(solver.exploitability() < 0.1);
});

test("all three algorithms converge on a real spot; DCFR fastest", () => {
  const s = spot("Qs9h6d3c2s", "TT+,AJs+,KQs,QJs,JTs,T9s,98s,87s,AQo+,KQo", "77+,ATs+,KTs+,QTs+,J9s+,T8s+,98s,AJo+,KJo+", { pot: 10, stack: 40, oopBets: [0.5, 1.0], ipBets: [0.5, 1.0], raises: [1.0], maxRaises: 1 });
  const result = {};
  for (const alg of ["cfr", "cfr+", "dcfr"]) {
    const solver = new Solver({ ...s, algorithm: alg });
    solver.iterate(150);
    result[alg] = solver.exploitability();
  }
  assert.ok(result.dcfr < 1.0, JSON.stringify(result));
  assert.ok(result.dcfr < result.cfr && result["cfr+"] < result.cfr, JSON.stringify(result));
});

test("tree respects stack and raise caps", () => {
  const t = buildTree({ pot: 10, stack: 12, oopBets: [0.5, 2.0], ipBets: [1.0], raises: [1.0], maxRaises: 2 });
  for (const n of t.nodes) if (n.type === DECISION) assert.ok(n.contrib.every((c) => c <= 12));
  assert.ok(treeStats(t).decisions > 2);
});
