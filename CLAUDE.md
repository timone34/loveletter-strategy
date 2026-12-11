# CLAUDE.md

Guidance for AI agents working in this repo. Read this first; read the code for everything else.

## Project goal

A Python recreation of the card game **Love Letter** (4 players), built as a framework for:

1. **Writing bots** (Strategies) that are easy to program and only see what they legitimately could.
2. **Running diagnostics** on bot versions: simulate many games, compute stats, compare bots.
3. **Finding a "perfect" strategy**, by iterating on bots and measuring each iteration.

The game rules ("the bones") should be solid but as simple as possible, so Strategies and stat-crunching Observers are easy to write.

Secondary goal: a **YouTube video** on Love Letter and the bot-building journey, in the style of Sebastian Lague: a short rules section, then results over code (what each bot iteration adds and how much it improves). Prioritise clear, reproducible results and good visuals over polishing code internals.

## Git and branches (read before any commit or push)

- **NEVER commit to or push to a branch whose name doesn't start with `claude/`.** Check `git branch --show-current` before every commit and push.
- Work goes on clearly named `claude/<topic>` branches made from an up-to-date `main`, one per piece of work.
- Commit and push to `claude/` branches freely whenever you make an edit. Keep every local branch in sync with GitHub (`gh` is installed).
- Only ask before opening a PR into `main`. When you think a feature is finished, first ask the owner to test it, then ask to open the PR.
- Don't merge into, push to, rebase or reset the owner's branches (`main`, ...) unless explicitly asked. Merging `main` *into* a `claude/` branch is fine.
- **Don't leave old branches lying around.** Delete merged branches locally and on GitHub. Abandoned or superseded work is simply deleted too. Only archive (`archived/<name>`) a **really big** architectural difference or complete rework, e.g. `archived/copilot`, which built the whole website differently.

## Working agreement

- **Do not repeat yourself, and do not suggest things that are already implemented.** Check the code before proposing a feature.
- Game logic and stats correctness matter more than speed: wrong numbers fail silently and will be presented publicly. Sanity-check changes: equal bots win about 25% each, win rates sum to 100%, the same seed/deck gives the same result.
- The owner is fairly experienced with Python/numpy, new to pandas, and new to frontend/web development. For frontend work, explain what each file does so the design can be extended by hand. Agents for web plumbing are fine; bot logic and metric definitions deserve more care and explanation.
- The owner uses a type checker: keep annotations correct (e.g. `Card | None`, pandas return types).

## Architecture rules

- `engine/` is the hard rules and **must never import from outside `engine/`**. Bots, observers, stats, LLN and the server depend on it, never the other way around. If a change changes the game itself, it belongs in `engine/`; everything else gets its own folder. Entry points (`main.py`, `experiment.py`, `server.py`) stay in the repo root.
- Strategies only get legitimate information (`engine/view.py`). The webapp uses the same redaction for the human seat.
- History dataclasses are write-only while a game runs; the game never reads them back.
- Shared targeting code belongs in the `Card` base class rather than repeated per card (still being cleaned up).

## Bots so far (the "ladder")

Random → NoPrincessDumb (never plays the Princess voluntarily) → NoPrincess (also never Princes itself while holding the Princess; no visible improvement over NoPrincessDumb in 10,000 games) → CardCounter (tracks cards out of play for Guard guesses) → CardCounterV2 / FastCardCounterV2 (joint odds over all opponents; with nothing narrowed down that's CardCounter's odds, so it plays exactly like CardCounter. The slow CardCounterV2 stays as a bot: the reference for the odds, and a think-time yardstick, since bots that narrow hands down shouldn't think longer than it did) → PriestKnowledge (Priest looks, for Guard guesses only; +1 point win rate, within noise) → CardCounterV3 (FastCardCounterV2's choices, but planned as one move: same win rate, as intended).

The plan is in `docs/bots-roadmap.md`. New bots plan the whole turn at once: subclass `PlanningStrategy` (`engine/strategy.py`) and write `decide(view) -> Action`; `engine/actions.py` lists the legal moves. CardCounterV3 (`bots/bot_card_counter_v3.py`) is the base for the next steps: knowledge switches (`bots/knowledge.py`, `tests/test_knowledge.py` checks in real games it never rules out a card someone really holds), the odds (`bots/odds.py`), `sensible` (drop bad moves) and `pick`. Acting on Priest knowledge was +5 points of win rate in a removed prototype (PriestKnowledgeV2: commit bcd5c72). The older bots answer the engine's questions one by one; keep their play as it is, they're the ladder's record. The folder's layout is in the `bots/__init__.py` docstring (one file per family; inside `bots/`, import a bot from its own file).

Planned: the steps from here to an evaluation-function bot that looks ahead, chess-bot style, are in `docs/bots-roadmap.md`; keep its checkboxes up to date.

Record each bot's results under a fixed experiment setup (same opponents, same number of games). Negative results are as valuable as positive ones: good material for the video.

## Love Letter Notation (LLN)

A chess-PGN-inspired notation for recording games, currently **LLN 1.5** (the writer and parser in `lln/` are the spec; `games/example_game_annotated_v1.5.lln` explains it). Design decisions:

- Four players only for now. Seats are absolute. Cards seen via a Priest are not recorded. A Guard guess is never a Guard. Skipped turns of rejected players stay in the file.
- The examples in `games/` (1.4 and 1.5 versions of the same game) must keep parsing; older files are in `games/legacy/`.
- Replaying a recorded deck order with different bots is an intended use (`rerun_decks`); `simulate(seed=...)` gives new runs on identical decks.
- 1000 games are ~650 KB in 1.5; compressing (`.lln.bz2`, ~10x) is the next option if size matters.

## Webapp

`python dev.py` starts the game server and Vite together. Every PR runs `.github/workflows/check.yml`: `pytest` and `pyright` (config in `pyrightconfig.json`, standard mode, with `pandas-stubs`), then in `web/` `format:check`, `lint` and `build` (which type-checks); keep them green.

The main workspace. Everything starts on one setup page (`/new`, `web/src/pages/setup/`): a lineup of four bots plus a mode switch. The bot library shows one card per bot family (`family`, `version`, `listed` on each bot, sent by `/api/bots`) with a version dropdown:

- **Play**: you take a seat (the fourth bot sits out), then the table (`/play/table`), live against own bots via the WebSocket. The table has its own top bar (no site header) and fits a 1920×1080 or 1600×900 window: card sizes are CSS variables on the felt that shrink with the window height (`Play.tsx`). Cards are uniform in design, only the LLN letter differs, plus a triangle in the bottom-left corner in the card's own colour (`--card-1..8`; bottom-left because that corner stays visible when cards overlap).
  - Table features: icon toolbar (lucide-react), full screen (F, the whole page like F11), on-table speed, reveal hands turns the cards over (`planFlip`), cheat sheet (C) with optional unseen counts, action log with each turn's LLN line (sent by the server) and history browsing (←/→, End = live; the game keeps running; animations only play forward: a step back or a far jump shows the line before the target, then replays the turn into it: `useBrowse.ts`), keyboard play (1-9; a Guard guess by card value), click-to-target (targetable seats glow and show their key), the picked card stays raised until it's played, "Back" on target/guess prompts (the server's `Web_Strategy` asks card, target and guess all inside `choose_card`, so the card can still change), a round summary.
  - No popup box: `TableTalk.tsx` fills the felt's middle row either side of the deck. Left, in words: what just happened, or what's asked (prompts, round result, game over, paused, errors). Right: only things to click or look at (the Guard guess as small cards, the showdown cards, buttons).
  - The setup page starts from defaults on every visit, except via the table's "Table settings" button (router state `keep`) or a Stats page's "Edit & run".
  - Animations (`web/src/pages/play/motion/`, using `motion`): `plan.ts` turns each event into card flights between `data-slot`s and badges (worked out from the event, since cards have no identity); `FlightLayer.tsx` flies ghost cards over the table and hides the destination until they land. Durations scale with speed and fit inside the server's `PACE`.
- **Watch**: four bots play one game on the same table (`TableConfig.mode == "watch"`, no human seat, `youSeat` null), one seat per corner, clockwise from bottom left, all the same size.
- **Simulate**: runs play in the background (`runs/`, one at a time) and land on their Stats page. `RunToasts.tsx` toasts "run finished" (and "server unreachable") on any page, polling the cheap `/api/simulations/active`.
- **Replay** (`/replay`, `web/src/pages/replay/`): paste or type LLN, checked as you type (`POST /api/lln/check`, `lln/tools.py`), then the table plays it move for move (`TableConfig.mode == "replay"`, a `ReplayGame` in the server's Session; a later round is reached by a silent `catch_up` message). Hand-written LLN is a *draft* (`draft=True` in `lln/parser.py`: no [Score]/[Dealer]/[Result] needed, may stop mid-round, every move still checked). "Find a moment" searches a saved run's LLN for a move (regex over the turn text) and opens that round. Meant for the video: show exactly the scene you talk about.
- **Presentation mode** (P, in Watch and Replay): no header or side panels, a 16:9 felt as big as the window, type at 125%. For screen recording.
- **History / Stats**: the simulation history (`/stats`, saved in `simulations/`) and one run's stats (`/stats/<id>`, a dashboard: `web/src/pages/stats/dashboard/`), filling in live while it plays. The stat definitions live in `stats/tally.py` (docstring); the charts are hand-written SVG/CSS in `web/src/pages/stats/charts/`. Changing what a saved stat means or how it's stored: bump `FORMAT` in `runs/history.py`, so older runs show as outdated (re-runnable from their seed) instead of with wrong numbers.
- **Performance** (the Performance view of a run's Stats page): `stats/timing.py` wraps each bot in a stopwatch (`TimedStrategy`, outside `engine/`; timed games are identical to untimed ones) when the run's "Measure think time" toggle (`measureTime`) is on. Every run also times its phases (play / count / LLN). The latest speed per lineup is kept in `simulations/meta/lineup_speeds.json` for the Setup page's time estimate. Times are wall time: never compare them across machines.

Style: modern, slightly "vibe-coded" but in the owner's own coding style. Geist (Geist Mono only for LLN/code), palette "Moss" in `web/src/index.css`: earthy (whites/blacks, beiges, greens; light green is the favourite colour, but not too bright). `/styleguide` (not in the menu) shows every token and component in both themes. Light/dark/system theme in `web/src/theme.ts` (tokens swap on `data-theme="dark"`). The UI is Tailwind v4 + shadcn/ui (`docs/ui-overhaul.md` has the phases and decisions; keep its checkboxes up to date). Conventions (details in `web/README.md`): classes in the JSX, colours and sizes only through the tokens in `index.css` (`bg-(--surface)`, `text-label`, ...), no new `.css` files (keyframes go in its `@theme` block, bundles of styles as an `@utility` like `felt`), shadcn components added with the CLI into `components/ui/` and then mapped onto our tokens, `Hint` instead of `title=""`. The stats charts keep their own SVG (`charts.css`).

Ideas on the table: a Bots page (the ladder: each bot's results across runs, compare two runs), showing bots' reasoning while watching, accounts with online play and career stats. Not a focus yet: a Stockfish-like engine (best moves, LLN lines, hit-chance percentages).

## Next steps under consideration

- A `strategy` column in the stats tables, so bot versions can be compared when seats rotate and names differ.
- Duplicate deals in `simulate()`: replay each shuffle with rotated seats so luck cancels out and fewer games are needed.
- A single "ladder" experiment function: bot in, win rate and CI against a fixed field out.
