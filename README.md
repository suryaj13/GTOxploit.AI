# max-exploit

**Find out how you actually play poker, and how to beat everyone else.** Play heads-up against five player types. max-exploit derives your strategy from your hands, grades every decision against the opponent's *exact* range, and ranks your leaks by what they cost in bb/100. Then a CFR solver **node-locks** any opponent, you included, and solves for the maximum-exploit line.

> **This is my cornerstone project.** It is where most of what I've been building meets: the range-vs-range CFR solver from [nano-solver](https://github.com/suryaj13/nano-solver), exact Bayesian range reading and equity, opponent models as explicit policies, node locking, and the habit of grading decisions with numbers instead of results. (It was called GTOxploit until December 2026.)

**[▶ open it live](https://suryaj13.github.io/max-exploit/)** · runs entirely in your browser · no account, no server

![the landing page: one hand, five opponent types, the verdict flips](assets/home.png)

## What you can do

**1. Play 100–500 hands.** Heads-up no-limit hold'em at 100bb against a Nit, a Calling Station, a TAG reg, a Maniac and a Balanced player. Rotate through them every 25 hands, play one type, or play **Mystery** mode, where the opponent's type stays hidden until the block ends.

**2. Get every decision graded as you go.** After each hand, the review shows each of your decisions with your equity against the opponent's range at that moment, the price you were getting, how their range responds to a bet, and a verdict: overfold, overcall, missed value, missed bluff, or a bluff that doesn't work, with the cost in big blinds. A 13×13 heatmap shows their range at any point in the hand.

![playing](assets/play.png)

![your profile after 300 hands](assets/profile.png)

**3. See your strategy, derived.** VPIP, PFR, button opens, big-blind defense, 3-bets, c-bet and fold-to-c-bet, showdown stats, aggression, river bluff share, each next to the reference player. Preflop grids of what you did with every hand class from each seat. A postflop table of how you play strong, medium, draw and air hands on every street. The archetype you play most like. Results by opponent, with standard errors.

**4. Leaks, ranked by cost.** Mistakes are grouped by street, type and opponent (for example "overfold on the river vs Maniac") and ranked by total bb/100. Frequency leaks (folding too much to c-bets, never bluffing rivers) are listed separately with sample sizes.

**5. Review hands from your real games.** Type a hand in shorthand:
```
hero BB Qh Jh, 100bb
pre: raise 2.5, call
flop Qs 8d 4c: check, bet 1.6, call
turn 2h: check, bet 3.5, call
river 8s: check, bet 12, ?
```
Pick what kind of player they were, and every one of your decisions gets graded against that type's exact range, with a recommendation where you put the `?`. The answer flips with the opponent: here it's a fold vs a Calling Station (19.8% equity, needs 30.6%) and a clear call vs a Maniac (81.4%).

**6. The Exploit Lab: node locking.** Pick a river spot, then lock the opponent's strategy with a preset (Station, Nit, Maniac, TAG, "overfolds to bets", "never bluffs the river"), with **your own river tendencies** pulled from your hands, or by typing frequencies per hand-strength bucket, the way node locking works in GTO Wizard and PioSolver. The solver returns:
- **GTO vs GTO**, **GTO vs the locked player**, and **max exploit vs the locked player**, in bb
- the **exploitation frontier**: blend from GTO to the full exploit and see how much more you win against this player vs how much you'd lose if they counter-adjusted
- strategy grids for GTO, the exploit, and the difference at every node, plus plain-English changes ("air hands: size changes from bet 4.9 to bet 2.2", "good hands: bet 35% → 100%")

![exploit lab](assets/lab.png)

## How it works

**Why grade decisions instead of results?** Heads-up results swing about ±22bb per hand, so after 500 hands a win rate is only known to within about ±200 bb/100. Decisions can be measured on every hand.

**Opponents are explicit probabilistic policies** (`web/src/core/bots.js`). Each archetype is a parameter set (open %, defend %, 3-bet %, value threshold, bluff frequency, call threshold, size sensitivity, raise frequency) mapped through smooth sigmoids. The policy returns a probability for every legal action and hand, and that's what makes the next step exact.

**Range reading is exact Bayes** (`web/src/core/reader.js`). Replaying a hand, every opponent action multiplies the weight of each of the 1,326 combos by the probability that the policy takes that action with that combo, with card removal applied. The result is their actual range, not a guess.

**Decision grading.** Against that range: equity is computed exactly on the turn and river, and by sampled runouts on the flop. Facing a bet, EV(call) = equity × (pot + call) − call is compared with folding. With the option to bet, the opponent's range is run through its own policy against your bet size to get fold / call / raise frequencies and your equity when called. EVs cover the current street only: exact on the river, estimates earlier (the UI says so).

**Hand strength** (`web/src/core/strength.js`). Preflop uses a 169-class equity table (heads-up equity vs a random hand, 20k Monte Carlo trials per class, `bench/preflop_table.js`; AA = 84.8%, 32o = 31.8%). Postflop uses the hand's percentile among every combo that could be held on the board, plus a draw bonus for flush and straight draws.

**Archetype match and references** (`bench/reference_stats.js`). Each bot plays 6,000 hands against the whole field, and its measured stats become the reference. Your profile is matched to the nearest archetype on VPIP, PFR, big-blind folds, c-bet, fold-to-c-bet, showdown and aggression.

**The solver** (`web/src/core/solver.js`, from [nano-solver](https://github.com/suryaj13/nano-solver)) is range-vs-range Discounted CFR with O(n) blocker-exact terminal evaluation. Node locking pins one player's strategy at its nodes, and an exact best-response pass computes the max exploit. Locks are built per hand-strength bucket from a profile, and call frequencies shrink against overbets for everything but the nuts (per-profile `sizeSens`), so a "station" doesn't call 47bb shoves with air.

**Engine** (`web/src/core/holdem.js`): blinds, min-raise rules, all-ins with uncalled-bet refunds, runouts and split pots. Chips are integers (1bb = 100).

## Tests

```
npm test
```
- node locking: against a player who always calls, the exploit stops bluffing and keeps value-betting. Against one who always folds, every bluff bets. GTO never loses to a lock (up to solve precision). The full exploit beats GTO against the lock and carries more risk, and GTO itself is unexploitable.
- the hand parser: typed hands replay through the engine, stop at the `?`, and get graded like played hands. Bad input gets a clear error.
- the solver rediscovers the textbook polarized river equilibrium (bluffs = 1/3 of bets, call 50%), O(n) terminals equal the O(n²) reference, and the evaluator matches brute force.

## Limits, honestly

- The bots are heuristic policies, not solver strategies. TAG is the strongest and Maniac the weakest, and "Balanced" mixes value and bluffs at fixed ratios. Bot-vs-bot win rates carry roughly ±20 bb/100 of noise per 10k hands.
- Grading EVs ignore future streets before the river.
- The Exploit Lab solves river spots. Turn and flop solving (chance nodes) are next.
- Heads-up only.

## Layout

```
web/src/core/                          the engine, plain JavaScript with no dependencies
  holdem.js                            HU NLHE engine
  bots.js                              archetype policies
  reader.js                            Bayesian range reading, equity, decision grading
  stats.js                             strategy profile, archetype match, leaks
  lock.js                              lock profiles, GTO vs exploit analysis, frontier
  solver.js, tree.js, ...              CFR solver (from nano-solver) + node locking
  parse.js                             shorthand hand parser
web/src/App.tsx, views/                React shell and landing page (the live "who bet it?" demo)
web/src/legacy/                        controllers and markup for Play, My profile, Review a hand, Exploit Lab
web/src/legacy/worker.js               grading + solver in a Web Worker
docs/                                  the built site that GitHub Pages serves
bench/                                 preflop table, reference stats, bot matchups
```

```
cd web && npm install
npm run dev      # local dev server
npm run build    # writes the static site to ../docs
```

The built site in `docs/` is committed, so rebuild before pushing a change to `web/`. The shell and landing page are React with Tailwind; the four tool views are mounted by React but still rendered by their original controllers. UI components are vendored as source under `web/src`: [BoardUI](https://www.boardui.com) (tabs, buttons, segmented control and design tokens, MIT), [React Bits](https://reactbits.dev) (split-flap verdict, spotlight cards) and [Animate UI](https://animate-ui.com) (sliding number). Their licence files sit next to the code. Type is IBM Plex (OFL).

On the table, `F` folds, `C` checks or calls, `1`-`3` pick a bet size and `A` moves all in.

The earlier Next.js/FastAPI prototype lives in git history.
