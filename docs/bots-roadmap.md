# Bots roadmap

From the card-counting bots we have now to a chess-engine-style bot that looks into possible futures.
Each step is one bot (or one switch on a bot), measured against the step before it under the same
experiment setup. Negative results are kept: they're video material too.

Status markers: `[ ]` todo, `[~]` in progress, `[x]` done.

The story in four parts: **knowledge** (yes/no facts about cards), **hand-written rules** (using those
facts well), **probabilities** (weighing what's likely, not just what's possible), **search** (looking
ahead).

---

## Done so far

- [x] Random → NoPrincessDumb → NoPrincess → CardCounter → CardCounterV2 / FastCardCounterV2 →
  PriestKnowledge (see "Bots so far" in `CLAUDE.md`).

Known flaw: PriestKnowledge only uses what it saw with a Priest once it has *already* decided at random
to play a Guard, so about 1/3 of its chances. Keep it anyway: it's a good before/after for the video.

---

## A. Knowledge: use every fact on the table this round

### 1. CardCounterV3: plan card, target and guess together `[x]`

Look at everything known before choosing which card to play, instead of picking the card first and the
target and guess after. Every later bot builds on this "consider every legal move, then pick one" loop.

Built as `decide(view) -> Action` (`PlanningStrategy` in `engine/strategy.py`, `legal_actions` in
`engine/actions.py`). `bots/bot_card_counter_v3.py`: what I know (`Knowledge` + `bots/odds.py`) →
every legal move → drop the bad ones (`sensible`) → `pick`. V3 makes FastCardCounterV2's choices, so
the result is meant to be a tie: it checks the new structure, it doesn't add strength.

Result (vs FastCardCounterV2 + 2× Random, seats rotating, game win rate): 10,000 games: V3 43.1%,
FastCardCounterV2 in the same seat 41.8%; 20,000 more on a new seed: 41.7% vs 42.5%. Together 42.2%
vs 42.3%: equal, as intended. `tests/test_planning.py` checks every turn that V3's options are exactly
V2's.

Side finding: two identical FastCardCounterV2s at that table differed by 0.6 and 1.6 points, and it's
always the one in the "Test" seat (the seat before the other card counter) that's ahead. Seat order
matters, so the ladder experiment should vary who sits next to whom, not only rotate.

---

## B. Hand-written rules: play the information well

### 2. PriestKnowledgeV2: use every Priest chance `[ ]`

CardCounterV3 plus remembering what a Priest showed, used for every decision, not only for Guard
guesses after a random Guard. A removed prototype of this (PriestKnowledgeV2, commit bcd5c72) gained
about +5 points of win rate. Keep the old PriestKnowledge for comparison.

### 3. Full-round knowledge `[ ]`

Use every extra bit of information this round, via `bots/knowledge.py` (`Knowledge`: learn, exclude,
forget, swap, out):

- King swaps (I know what I gave away, and what I got).
- Baron comparisons and other cards seen or ruled out.
- A Countess play (rules out nothing for sure, but see step 6) and forced plays.
- **Baron risk:** how likely am I to win a comparison against this player? Play the Baron, or not,
  based on that probability.
- **Showdown risk:** when the deck is low, keep the card most likely to win the final comparison
  against everyone still in.

Build each source as a switch on one bot, so its value can be measured on its own.

### 4. Defence: what do others know about me? `[ ]`

The reverse of step 3. If someone saw my card (Priest) or knows it (King swap), get rid of it, play the
Handmaid, or expect a Guard. Still yes/no facts, no model of how opponents play.

### 5. Game-score awareness `[ ]`

Use the score of the whole game, not just the round: prefer targeting a player close to winning the
game, take more risks when behind and play safer when ahead.

Measure on **game** wins, not round wins: round win rate may stay flat or drop while game win rate
rises. Needs more games for a clear result.

---

## C. Probabilities: weigh what's likely

### 6. Reading opponents' choices `[ ]`

Weigh possible hands by what each player chose to do, not only by which cards are left. Someone who
kept a card over a Guard likely holds something high; a Countess play suggests a King or Prince; an
early Handmaid protects something. Needs a model of how opponents play: start with "like me" or
"random".

Measurable on its own: feed the weighted odds into the decisions that already exist (Guard guesses,
Baron risk, Priest targets).

Note: with "they play like me", the model changes whenever an earlier bot changes, so re-run this
step's results after such a change.

### 7. One move ahead, by expected value `[ ]`

For every legal move, add up what it's worth: chance of knocking someone out, minus the chance of being
knocked out next, with the odds from step 6. The game-score rules of step 5 become weights in this sum.
No evaluation function yet. This is the bridge from hand-written rules to search.

---

## D. Search: look into possible futures

### 8. Evaluation function plus lookahead `[ ]`

Score a position (who's alive, hand strength, who's protected, what others know about me) and search a
few moves deep, averaging over the cards I can't see. Pick the move with the highest expected value.

### 9. Self-tuned weights `[ ]`

Let self-play find the evaluation weights (genetic algorithm, CMA-ES or hill-climbing) instead of
setting them by hand.

### 10. Full engine `[ ]`

Chess-style minimax needs every card visible, so it doesn't fit Love Letter as is. Options:

- **Determinized search**: guess the hidden hands many times (weighted by step 6), search each guess as
  if all cards were face up, pick the move that does best on average. The realistic "Stockfish for Love
  Letter".
- **Information-Set MCTS**: a Monte Carlo tree search variant that avoids determinized search's main
  flaw, assuming it will know things it won't.
- **CFR** (counterfactual regret minimization, the method behind poker bots): the honest answer to
  "perfect strategy". With four players there's no single unbeatable strategy, only one that's best
  against a given field. Worth saying in the video.

---

## Measuring

- [ ] **Duplicate deals** in `simulate()`: needed from about step 3 on, when gains shrink to a few
  points and 10,000 games no longer separate signal from noise.
- [ ] **One ladder experiment** function: bot in, win rate and confidence interval against a fixed field
  out.
- [ ] **Think-time yardstick**: bots that narrow hands down need the joint-odds loop, so they think
  longer. Their think time per cycle (Performance page) should stay under the slow CardCounterV2's,
  which runs the full loop every turn (about 240 µs in cycle 1, falling to a few µs by cycle 5).
- [ ] **Ratings from mixed tables** (Elo-style) next to the fixed field: a bot tuned against
  CardCounter may do worse against stronger bots.
