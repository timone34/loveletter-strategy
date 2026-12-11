# Love Letter Strategy

This is my Love Letter Strategy project. I played (a version of) this game with my friends, and, naturally, we discussed the optimal strategy.
So, I'm making this to answer the question: **How do you play a perfect game of Love Letter?**

This is not an easy question to answer by any stretch of the imagination. It raises a bunch of other questions, such as: "What even is perfect play?" or "How much is luck involved?"

The project consists of:

- A **Python game engine** that plays full games of Love Letter between pluggable strategies (bots or humans).
- A set of **bots** of increasing sophistication, to compare against each other.
- A **simulation and statistics** package for running thousands of games and measuring how strategies perform.
- A **web interface** (React + FastAPI) for playing against the bots, running simulations and comparing their stats in the browser.
- **Love Letter Notation (LLN)**, a text format for recording games, described below.

## Getting started

### Requirements

- Python 3.10+
- Node.js 20+ (only for the web interface)

### Install

```bash
python -m venv .venv
# Windows:      .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
pip install -r requirements.txt
```

### Tests and type check

With the virtual environment active (pyright uses the `python` it finds first):

```bash
python -m pytest -q
python -m pyright   # settings in pyrightconfig.json
```

Every pull request runs both on GitHub, plus the website's checks.

### Watch a single game in the terminal

```bash
python main.py
```

Plays one game (first to 3 round wins) between the bots configured in [main.py](main.py) and logs every turn to the console. To play yourself, swap one of the bots for `TerminalPlayer()`.

### Run a simulation

```bash
python experiment.py
```

Simulates 1000 games (rotating seats between games so no bot gets a seat advantage), builds a dataset from the game histories and prints win rates (with Wilson confidence intervals) and Guard accuracy. Edit the lineup and `n` in [experiment.py](experiment.py).

#### Comparing bots on the same decks

Pass a `seed` to `simulate()` to give every lineup exactly the same decks:

```python
from stats import simulate

old = simulate(1000, {"Alice": RandomChoice(), "Bob": RandomChoice(), "Charlie": RandomChoice(), "Diane": RandomChoice()}, seed=42)
new = simulate(1000, {"Alice": CardCounter(), "Bob": RandomChoice(), "Charlie": RandomChoice(), "Diane": RandomChoice()}, seed=42)
```

With the same seed, round *r* of game *i* always gets the same deck, no matter what the bots do, so differences between the two runs come from the bots and not from luck of the shuffle. The seed also fixes the bots' own random choices, so running the same lineup with the same seed twice gives identical games. Without a seed, every run is shuffled differently, as before.

### Play in the browser

From the project root, with the virtual environment active:

```bash
python dev.py            # the game server and the web front end together; Ctrl+C stops both
python dev.py --reload   # also restarts the game server when you change a .py file
```

The first time, it runs `npm install` in `web/` for you. (By hand, it's two terminals:
`uvicorn server:app --port 8000` in the root and `npm run dev` in `web/`.)

Then open http://localhost:5173. The Vite dev server proxies `/ws` and `/api` to the FastAPI server on port 8000. Everything starts on the **New** page: pick a lineup of bots, then choose a mode:

- **Play**: you and three bots, on the table.
- **Watch**: four bots play one game on the table at the speed you choose, with every hand face up (or only what a spectator could see).
- **Simulate**: four bots, many games. Choose the number of games, round wins to win, seat rotation, a seed and whether to keep the games as LLN, and press Run. Runs play in the background, one at a time.

**History** lists every simulation; each run has its own stats page (see [Statistics](#statistics)), which fill in live while it plays. *Run again* repeats a run game for game (same seed); *Edit & run* starts a new one from its settings; runs that kept their games can be downloaded as `.lln`.

**Replay** plays LLN on the table, move for move: paste a game or type your own scene (it's checked as you type, and errors point at their line), pick a round and press *Play on the table*. Hand-written LLN may be a *draft* (see [Drafts](#drafts-hand-written-scenes)). *Find a moment* searches a run that kept its games for a move, such as "a bot plays the Princess" or "a Guard hits", and opens that round. On the table, **P** turns on presentation mode for recording: no header or side panels, a 16:9 table as big as the window, larger type.

Runs are saved in `simulations/` (one JSON file per run, plus a compressed `.lln.bz2` if it kept its games). Every saved run records the format of its stats; a run saved by an older format is still listed, marked *outdated*, and can be run again from its seed.

## Project structure

[engine/](engine/) holds the hard rules of the game and imports nothing from outside itself. Everything else builds on top of it.

| Path | Contents |
| :--- | :--- |
| [engine/game.py](engine/game.py) | `Game`, `Round` and `Turn`: the core game loop |
| [engine/cards.py](engine/cards.py) | The eight card types and their effects |
| [engine/deck.py](engine/deck.py), [engine/player.py](engine/player.py) | Deck and player state |
| [engine/strategy.py](engine/strategy.py) | `Strategy` base class: the interface every bot implements; `PlanningStrategy`: the same, as one `decide(view)` |
| [engine/actions.py](engine/actions.py) | `Action` (card, target, guess) and `legal_actions(view)`: every move a player may make |
| [engine/view.py](engine/view.py) | `PlayerView`: the information a player is allowed to see (hidden cards redacted) |
| [engine/history.py](engine/history.py) | Records of every turn, showdown, round and game |
| [engine/observer.py](engine/observer.py) | `Observer` base class: hooks into game events |
| [bots/](bots/) | Bot strategies (see below) |
| [humans/](humans/) | Strategies played by a person: `TerminalPlayer`, for playing in the terminal |
| [observers/](observers/) | Observer implementations; `ConsoleLogger` prints games to the terminal, `LLNWriter` saves them as `.lln` files |
| [lln/](lln/) | Love Letter Notation: writing (`save_lln`) and parsing (`load_lln`) `.lln` files; `tools.py` checks LLN and finds moves for the Replay page |
| [stats/](stats/) | `simulate()` / `iter_games()`, `Tally` (the stats the webapp shows), `Dataset`, metrics (`winrate`, `guard_accuracy`, ...) and plots |
| [runs/](runs/) | Simulation runs for the webapp: settings, a background queue and the saved history |
| [dev.py](dev.py) | Starts the game server and the web front end together for development |
| [server.py](server.py) | FastAPI server: the table WebSocket for Play and Watch (`/ws/play`), the bot list and the simulations API (`/api/...`) |
| [web/](web/) | React + TypeScript + Vite front end |
| [games/](games/) | Example games recorded in LLN |
| [.github/workflows/check.yml](.github/workflows/check.yml) | The check on every pull request: `pytest` and `pyright`, then the website's formatting, lint, type check and build |

## Bots

| Bot | Class | Behaviour |
| :--- | :--- | :--- |
| Random Bot | `RandomChoice` | Picks cards, targets and guesses at random. |
| No Princess Bot (dumb) | `NoPrincessDumb` | Never plays the Princess; everything else random. |
| No Princess Bot | `NoPrincess` | Never plays or discards the Princess voluntarily; everything else random. |
| Card Counter Bot | `CardCounter` | Keeps track of which cards are still unseen and guesses the likeliest one with a Guard. |
| Card Counter Bot v2 | `CardCounterV2`, `FastCardCounterV2` | The odds worked out jointly over all opponents. Plays exactly like Card Counter (with nothing narrowed down the odds are the same); Fast is the base for bots that know more about a hand. The slow one loops over every combination of hands: the reference for the odds, and a yardstick for think time. |
| Priest Knowledge Bot | `PriestKnowledge` | Uses its Priest looks for its Guard guesses only. |
| Card Counter Bot v3 | `CardCounterV3` | Card Counter v2's choices, but it lists every legal move first and then picks one: the base for the next bots ([docs/bots-roadmap.md](docs/bots-roadmap.md)). |

### Writing your own bot

The simplest way: subclass `PlanningStrategy` and write one method, `decide`, which gets your `PlayerView` (your hand, every player's public state: discards, protection, rejection; the number of cards left in the deck and a redacted log of the round so far) and returns the whole move at once: an `Action(card, target, guess)`. `legal_actions(view)` lists every move you're allowed to make.

```python
import random

from engine import Action, PlanningStrategy, legal_actions

class MyBot(PlanningStrategy):
    def __init__(self):
        self.id = "MyBot"
        self.name = "My Bot"
        self.description = "What this bot does."

    def decide(self, view) -> Action:
        return random.choice(legal_actions(view))  # e.g. Action(Guard, 2, Priest): Guard on seat 2, guessing Priest
```

[bots/bot_card_counter_v3.py](bots/bot_card_counter_v3.py) is a full example, with card counting (`bots/odds.py`) and what's known about each hand (`bots/knowledge.py`).

The older bots subclass `Strategy` instead, where the engine asks one question at a time: `choose_card(player, playable)`, then from inside the card's effect `choose_<card>_target(player, targets)` and `guard_guess(player, target)` (`player.view` holds the view). See [bots/bot_random.py](bots/bot_random.py).

Besides `id`, `name` and `description`, a bot can set `family` and `version` (the setup page shows one card per family with a version dropdown) and `listed = False` (kept in the code, hidden from the library). Add it to [bots/\_\_init\_\_.py](bots/__init__.py) and put it in the lineup in `main.py` or `experiment.py`.

## Rules

In Love Letter, your objective is to get your letter to the princess. To do this you pass your letter to different members of the court, represented by cards.

Every player gets dealt a starting card. Another card is put aside, face-down.
On a player's turn, they take a second card into their hand and play one of the two.
Once there are no cards remaining, the players compare hands. The player with the highest value card wins the round.
A round also ends when only one player is left who hasn't been rejected.

The deck has 16 cards:

| Value | Card | Copies | Effect |
| :---: | :--- | :---: | :--- |
| 1 | Guard | 5 | Guess another player's hand (you can't guess a Guard). If you're correct, the other player is rejected. |
| 2 | Priest | 2 | Look at another player's hand. |
| 3 | Baron | 2 | Compare your hand with another player's. The player with the lowest hand is rejected. |
| 4 | Handmaid | 2 | You are protected until your next turn. No player can target you with a card effect. |
| 5 | Prince | 2 | Choose a player (including yourself); this player discards their hand and draws a new card. |
| 6 | King | 1 | Trade hands with another player. |
| 7 | Countess | 1 | If you have this card and a King or Prince, you must play this card. |
| 8 | Princess | 1 | If you play or discard this card, you are rejected. |

## Love Letter Notation (LLN)

In this project, I'll be using my system for saving games of Love Letter called Love Letter Notation (or LLN for short).
It's inspired by PGN and FEN, chess notation systems.

All cards get shortened to a letter, just like pieces in chess notation. Some turn results are also stored as symbols.

| Card/Result | Letter |
| :-------- | :-------: |
| Guard | g |
| Priest | p |
| Baron | B |
| Handmaid | H |
| Prince | P |
| King | K |
| Countess | C |
| Princess | Q |
| Player rejected | - |
| Turn results in rejection of target | # |
| Player wins Baron comparison | > |
| Player loses Baron comparison | < |
| Baron comparison ends with tie | = |
| Target protected by Handmaid | * |

Every game of Love Letter is determined most of all by the order of the deck. I've come up with a system that uses this to its advantage.
At the very start of a round, the deck is shuffled. Its order is saved in a string of 16 card letters. For example: `CBpBQgpgggHPgPKH`. Cards at the front of the string represent the top of the deck.
Thus we can immediately see the card put aside is the Countess.
If we know who is dealing this round, the starting hands are determined as well. The player who is after the dealer in rotation receives the second card in the deck string, the next player the third, etc.

A move is the card played, optionally followed by a target seat, a `:` and a Guard guess, and finally a result symbol, e.g. `g1:H`, `p4*` or `B3<#`. A `-` is the turn of a player who has already been rejected.

A file starts with `[Version: ...]`, followed by the lineup shared by every game in the file: the seats (name and strategy) and `[Target]` (round wins needed to win a game). Each game then has its `[Score]` (the final score per seat). In a multi-game file where players change seats between games, as `simulate()` does, a game says `[Rotation: k]`: seat 1 is taken by whoever had seat 1+k in the shared lineup, and so on. A game with a completely different lineup lists its own `[Seat]` tags instead. Each round has its number, the dealer's seat, the deck string and the result (`W3`: seat 3 wins; `T13`: seats 1 and 3 tie). The turns follow, one line per cycle, in the order they were played, like moves in chess notation. Text after `//` is a comment.

What does a game of Love Letter look like in LLN? This one is played to a single round win:

```
[Version: 1.5]

[Seat 1: Alice, RandomChoice]
[Seat 2: Bob, RandomChoice]
[Seat 3: Charlie, RandomChoice]
[Seat 4: Diane, RandomChoice]
[Target: 1]

[Game: 1]
[Score: 0-0-1-0]

[Round: 1]
[Dealer: 1]
[Deck: CBpBQgpgggHPgPKH]
[Result: W3]

1. g1:H p2 g1:Q# -
2. g3:H g2:B# H -
3. - p4* g3:K -
4. - P3 B3<#
```

Seat 1 deals, so seat 2 plays first in every cycle: in cycle 1, Bob plays `g1:H`, Charlie `p2`, Diane `g1:Q#` (rejecting Alice), and Alice's turn is skipped (`-`).

Turns can also be written one per line in the long form `cycle.seat. move`, e.g. `1.2. g1:H` (cycle 1, seat 2). This is handy for commenting on each turn, and the two forms can be mixed. Earlier versions of LLN (1.4 and before) always used the long form and repeated the seats in every game.

The same game is in [games/example_game_v1.5.lln](games/example_game_v1.5.lln), and with commentary per turn in [games/example_game_annotated_v1.5.lln](games/example_game_annotated_v1.5.lln). The LLN 1.4 versions are [games/example_game.lln](games/example_game.lln) and [games/example_game_annotated.lln](games/example_game_annotated.lln). Files in even older LLN versions are kept in [games/legacy/](games/legacy/).

### Loading LLN files
[lln/parser.py](lln/parser.py) turns `.lln` files (versions 1.3, 1.4 and 1.5) back into `GameHistory` objects. Since 1.4, the round-win target is stored in a `[Target: n]` tag. For 1.3 files, pass `target_round_wins=` yourself (default 3).

```python
from lln import load_lln

histories = load_lln("games/2026-11-23/CardCounter-v-3xRandomChoice_n1000.lln")
```

A file only stores the deck, the dealer and the players' choices. The parser replays each game through the real engine to fill in everything else (held/drawn cards, Priest sightings, Prince redraws, King swaps, rejections, showdowns). It then checks every turn, result and score against the file. If something doesn't match, it raises an `LLNParseError` that gives the line number.

### Drafts: hand-written scenes

`parse_text(text, draft=True)` and `replay(parsed, draft=True)` accept LLN that a game didn't write: [Score], [Dealer] and [Result] may be left out ([Target] defaults to 3), and the last round may stop anywhere, even mid-turn. Every move that *is* there is still checked against the real engine, so a draft can't show something the rules don't allow. The Replay page uses this, so a scene only needs its seats, the [Deck] and the moves:

```
[Version: 1.5]
[Seat 1: Alice, CardCounter]
[Seat 2: Bob, RandomChoice]
[Seat 3: Charlie, NoPrincess]
[Seat 4: Diane, RandomChoice]

[Game: 1]
[Round: 1]
[Deck: gQgpBHgggpBHPPKC]
1. Q#
```

A complete file is parsed strictly as before (`load_lln`, `parse_lln`).

### Replaying recorded decks with other bots

`rerun_decks` plays the decks from recorded games again with a different lineup. Round *r* of game *i* gets the deck that round *r* of recorded game *i* had:

```python
from lln import load_lln, rerun_decks

recorded = load_lln("games/2026-11-23/CardCounter-v-3xRandomChoice_n1000.lln")
rerun = rerun_decks(recorded, {"Alice": NoPrincess(), "Bob": RandomChoice(), "Charlie": RandomChoice(), "Diane": RandomChoice()}, seed=1)
```

The new bots may need more rounds than the recording has. Those extra rounds get a seeded deck when you pass `seed` (reproducible), and a normal shuffle otherwise. For new simulations, `simulate(..., seed=...)` (see "Comparing bots on the same decks") is the simpler way to give lineups the same decks. `rerun_decks` is for decks you already have in a file.

## Statistics

To compare strategies with each other, we need a way of looking at the game data.
Various statistics can help us in our journey to find the way to perfect play.
These different stats can be split into multiple categories, which is also how a run's page on the **Statistics** tab is laid out.

Every stat can be shown per player, per bot (the players using the same bot, added together) or per seat. Rates come with a 95% Wilson confidence interval. The exact definitions are in the docstring of [stats/tally.py](stats/tally.py), which computes them game by game; [stats/metrics.py](stats/metrics.py) has pandas versions of win rate and Guard accuracy for working in a notebook.

### 1. Outcome stats
Did the bot win, and how?
These stats are important for observing which bot performs best.
- Game win rate (%), and how it developed over the run
- Round win rate (%). A tied showdown counts as a win for everyone in the tie.
- Cause of rejection: out to a Guard, an opponent's Baron, your own Baron, an opponent's Prince, your own Prince, the Princess, or still in but beaten at the showdown
- *Planned:* timing of rejections (which cycle), and who did it

### 2. Play stats
What did the bot actually do?
These stats are important for telling us what to improve.
- Guard accuracy (%): correct guesses out of guesses checked (a Guard on a protected player checks nothing and isn't counted), with a tick for the best a pure card counter could do on the same guesses (always naming the likeliest card by the face-up cards)
- Baron results: won, tied, protected, lost, and the share won by the card kept beside the Baron
- Priest follow-up: after a Priest look, how often the bot used it on its next turn when it could (a Guard naming the seen card, or a winning Baron). Looks the seen player has since blurred (played that kind of card, or was hit by a Prince or King) are dropped
- Card choices: for every pair of cards held, how often each was played, and how often the round was won after that choice

### 3. Context
How far can we trust these numbers?
Maybe the least important, but still useful for our purposes.
- Games and rounds simulated, rounds per game, tied rounds
- Start card: round win rate by the card dealt, the luck of the deal
- Turn order: round win rate by when you move in the round, the game's own first-mover advantage (the reason seats rotate)
- Confidence intervals on every rate
- *Planned:* head-to-head comparisons and ratings
