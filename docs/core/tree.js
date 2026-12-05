// Heads-up river betting tree. Player 0 = OOP (acts first), player 1 = IP.
//
// config = { pot, stack, oopBets: [0.33, 0.75], ipBets: [0.5, 1.0], raises: [1.0],
//            maxRaises: 2, allIn: true }
// Bet/raise sizes are fractions of the pot; a raise is sized as a fraction of the pot after
// calling. Anything within 75% of the remaining stack becomes an all-in.

export const DECISION = 0, FOLD = 1, SHOWDOWN = 2;

export function buildTree(config) {
  const { pot, stack } = config;
  const nodes = [];
  const add = (n) => { n.id = nodes.length; nodes.push(n); return n; };

  // contrib = chips each player has put in on this street; facing = amount to call for `player`
  function decision(player, contrib, raises, history, checkedTo) {
    const node = add({ type: DECISION, player, contrib: [...contrib], history, actions: [], children: [] });
    const other = 1 - player;
    const toCall = contrib[other] - contrib[player];
    const potNow = pot + contrib[0] + contrib[1];
    const behind = stack - contrib[player]; // chips player still has
    const push = (label, child, amount = 0) => { node.actions.push({ label, amount }); node.children.push(child); };
    const sizes = (fracs, base) => {
      const out = new Set();
      for (const f of fracs) {
        let amt = Math.round(f * base * 100) / 100;
        if (amt >= behind * 0.75) amt = behind;
        if (amt > 0) out.add(Math.min(amt, behind));
      }
      if (config.allIn !== false && behind > 0) out.add(behind);
      return [...out].sort((a, b) => a - b);
    };

    if (toCall === 0) {
      // check, or bet
      const afterCheck = checkedTo
        ? add({ type: SHOWDOWN, contrib: [...contrib], history: [...history, "check"] })
        : decision(other, contrib, raises, [...history, "check"], true);
      push("check", afterCheck);
      for (const amt of sizes(player === 0 ? config.oopBets : config.ipBets, potNow)) {
        const c = [...contrib]; c[player] += amt;
        const label = amt === behind ? `all-in ${fmt(amt)}` : `bet ${fmt(amt)}`;
        push(label, decision(other, c, 0, [...history, label], false), amt);
      }
    } else {
      push("fold", add({ type: FOLD, folder: player, contrib: [...contrib], history: [...history, "fold"] }));
      const callAmt = Math.min(toCall, behind);
      const c = [...contrib]; c[player] += callAmt;
      push(`call ${fmt(callAmt)}`, add({ type: SHOWDOWN, contrib: c, history: [...history, "call"] }), callAmt);
      const canRaise = raises < (config.maxRaises ?? 2) && behind > toCall && stack - contrib[other] > 0;
      if (canRaise) {
        const potAfterCall = potNow + toCall;
        for (const extra of sizes(config.raises ?? [1.0], potAfterCall).map((x) => x + toCall)) {
          const total = Math.min(extra, behind);
          if (total <= toCall) continue;
          const r = [...contrib]; r[player] += total;
          const label = total === behind ? `all-in ${fmt(total)}` : `raise ${fmt(r[player])}`;
          push(label, decision(other, r, raises + 1, [...history, label], false), total);
        }
      }
    }
    return node;
  }

  const root = decision(0, [0, 0], 0, [], false);
  // drop duplicate actions (e.g. two sizes both capped to all-in)
  for (const n of nodes) {
    if (n.type !== DECISION) continue;
    const seen = new Set();
    const keep = n.actions.map((a, i) => { const k = a.label; const ok = !seen.has(k); seen.add(k); return ok; });
    n.actions = n.actions.filter((_, i) => keep[i]);
    n.children = n.children.filter((_, i) => keep[i]);
  }
  return { root, nodes, config };
}

export const fmt = (x) => (Math.round(x * 10) / 10).toString();

export function treeStats(tree) {
  let decisions = 0, terminals = 0, actions = 0;
  const seen = new Set();
  (function walk(n) {
    if (seen.has(n.id)) return;
    seen.add(n.id);
    if (n.type === DECISION) { decisions++; actions += n.actions.length; n.children.forEach(walk); } else terminals++;
  })(tree.root);
  return { decisions, terminals, actions };
}
