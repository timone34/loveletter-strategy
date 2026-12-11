"""A move as one value, and every legal move from a player's view.

    for action in legal_actions(view):
        action.card, action.target, action.guess  # e.g. Guard, seat 2, Priest

A bot that plans its whole turn at once (PlanningStrategy in strategy.py) picks
one of these. The rules are the engine's own: the same Countess rule as
Player.playable_cards and the same targets as Round.get_valid_targets
(tests/test_planning.py checks that in real games).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

from .cards import GUESSABLE_TYPES, Card, Guard, playable

if TYPE_CHECKING:
    from .view import PlayerView


@dataclass(frozen=True)
class Action:
    card: type[Card]
    target: int | None = None  # seat, for a card that needs a target
    guess: type[Card] | None = None  # for a Guard


def playable_types(view: PlayerView) -> list[type[Card]]:
    """The card types I may play, in hand order (two of a kind count once)."""
    return list(dict.fromkeys(type(c) for c in playable(view.hand)))


def target_seats(view: PlayerView, card: type[Card]) -> list[int]:
    """Who `card` may target: everyone still in, protected players too (the card
    then does nothing), and myself only for a Prince. Seat order, like the engine."""
    if not card.targeted:
        return []
    return [
        p.seat for p in view.players
        if not p.rejected and (p.seat != view.seat or card.self_target)
    ]


def legal_actions(view: PlayerView) -> list[Action]:
    """Every move I can make this turn: each playable card, with each target
    and, for a Guard, each guess."""
    actions: list[Action] = []
    for card in playable_types(view):
        if not card.targeted:
            actions.append(Action(card))
            continue
        for seat in target_seats(view, card):
            if card is Guard:
                actions += [Action(card, seat, guess) for guess in GUESSABLE_TYPES]
            else:
                actions.append(Action(card, seat))
    return actions
