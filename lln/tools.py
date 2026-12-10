"""LLN helpers for the webapp's replay page: check a text as it's typed, cut one
game out of a file, and find moments (e.g. "someone plays the Princess") in a
run's saved games.

    from lln.tools import check, game_text, find_turns
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from engine import Observer
from engine.history import GameHistory, RoundHistory

from .parser import LLNParseError, ParsedGame, ReplayEnded, ReplayGame, parse_text, replay
from .writer import CARD_TO_LLN

MAX_CHECKED_GAMES = 200  # a whole run pasted in: check this many games, list the rest unchecked


class _Deals(Observer):
    """Keeps each round as it's dealt, so a draft's unfinished round is seen too."""

    def __init__(self) -> None:
        self.rounds: list[RoundHistory] = []

    def on_round_start(self, game: GameHistory, rnd: RoundHistory) -> None:
        self.rounds.append(rnd)


def _letter(card: Any) -> str | None:
    return CARD_TO_LLN[type(card)] if card is not None else None


def check(text: str) -> dict[str, Any]:
    """Everything the editor shows about `text`:

    - error: the first problem, {"line", "message"}, or None. Drafts count as fine
      (see lln/parser.py): a scene may stop anywhere.
    - complete: whether it's also a complete LLN file (what parse_lln accepts);
      `incomplete` says why not.
    - games: per game its players and, per round, the dealer, the burned card,
      everyone's first card and how many turns the file plays, for writing decks by hand.
    """
    result: dict[str, Any] = {"error": None, "complete": False, "incomplete": None, "games": []}
    try:
        parsed = parse_text(text, draft=True)
    except LLNParseError as exc:
        result["error"] = {"line": exc.line, "message": exc.message}
        return result

    for pg in parsed[:MAX_CHECKED_GAMES]:
        deals = _Deals()
        game = ReplayGame(pg, pg.target_round_wins or 3, draft=True, observers=deals)
        try:
            try:
                game.play()
            except ReplayEnded:
                pass
            game.verify()
        except LLNParseError as exc:
            result["error"] = {"line": exc.line, "message": f"game {pg.number}: {exc.message}"}
            return result
        result["games"].append(_summary(pg, deals.rounds, game))
    for pg in parsed[MAX_CHECKED_GAMES:]:
        result["games"].append({**_players(pg), "rounds": None, "checked": False})

    try:  # strict, as a saved file must be
        for pg in parse_text(text)[:MAX_CHECKED_GAMES]:
            replay(pg)
        result["complete"] = True
    except LLNParseError as exc:
        result["incomplete"] = exc.message
    return result


def _players(pg: ParsedGame) -> dict[str, Any]:
    return {
        "number": pg.number,
        "players": [{"name": n, "strategy": s} for n, s in zip(pg.players, pg.strategies)],
        "target": pg.target_round_wins,
    }


def _summary(pg: ParsedGame, dealt: list[RoundHistory], game: ReplayGame) -> dict[str, Any]:
    rounds = []
    for rh, pr in zip(dealt, pg.rounds):
        rounds.append(
            {
                "number": rh.number,
                "line": pr.line,
                "dealer": rh.dealer,
                "burn": _letter(rh.burn),
                "hands": [_letter(rh.starting_hands.get(seat)) for seat in range(len(pg.players))],
                "turns": len(rh.turns),
                "winners": rh.winners if rh in game.history.rounds else None,  # None: stopped mid-round
            }
        )
    return {
        **_players(pg),
        "rounds": rounds,
        "checked": True,
        "finished": game.history.winner is not None,
        "winner": game.history.winner,
    }


def game_text(text: str, number: int) -> str | None:
    """Game `number` of an LLN file as a file of its own: the header (version,
    shared seats) and that game's block. None if there's no such game."""
    lines = text.splitlines()
    starts = [i for i, line in enumerate(lines) if re.match(r"^\[Game:\s*\d+\s*\]", line.strip())]
    for k, start in enumerate(starts):
        if int(re.findall(r"\d+", lines[start])[0]) == number:
            end = starts[k + 1] if k + 1 < len(starts) else len(lines)
            header = lines[: starts[0]] if starts else []
            return "\n".join([*header, *lines[start:end]]).rstrip() + "\n"
    return None


@dataclass
class Moment:
    game: int
    round: int
    cycle: int
    seat: int
    player: str
    strategy: str
    move: str  # the turn as written, e.g. "Q#"

    def to_json(self) -> dict[str, Any]:
        return {
            "game": self.game, "round": self.round, "cycle": self.cycle, "seat": self.seat,
            "player": self.player, "strategy": self.strategy, "move": self.move,
        }


def find_turns(games: list[ParsedGame], pattern: str, limit: int = 100) -> tuple[list[Moment], int]:
    """Turns whose move matches the regular expression `pattern` in full
    ("Q#": someone plays the Princess; "g\\d:.#": a Guard that hits).
    Returns the first `limit` moments and how many there are in all.
    Raises re.error for a pattern that isn't valid."""
    regex = re.compile(pattern)
    found: list[Moment] = []
    total = 0
    for pg in games:
        n = len(pg.players)
        for pr in pg.rounds:
            dealer = pr.dealer or 0
            for i, turn in enumerate(pr.turns):
                if not regex.fullmatch(turn.body):
                    continue
                total += 1
                if len(found) < limit:
                    # turns are written in play order from the dealer's left, skipped ones included
                    seat = turn.seat if turn.seat is not None else (dealer + 1 + i) % n
                    found.append(Moment(pg.number, pr.number, turn.cycle, seat, pg.players[seat], pg.strategies[seat], turn.body))
    return found, total
