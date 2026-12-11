"""CardCounterV3: the first bot that plans its whole turn at once.

Every turn, in decide():

    1. what I know     Knowledge (bots/knowledge.py) and the odds (bots/odds.py)
    2. legal_actions   every move: each card, with each target and guess
    3. sensible        drop the moves it never makes
    4. pick            choose one of the rest

The ladder's later bots change these steps: switch on more knowledge (the class
flags), drop more bad moves, or pick better (e.g. a sure kill first).

V3 itself makes FastCardCounterV2's choices, so it should win just as often:
it uses only the face-up cards, never plays the Princess, never Princes itself
while keeping the Princess, guesses the likeliest card with a Guard, and picks
the rest at random (a random card, then a random target, then a random guess).
Not the same games though: the random calls come in a different order.
"""
from __future__ import annotations

import random
from collections.abc import Callable

from bots.knowledge import Knowledge
from bots.odds import Odds, hand_odds
from engine.actions import Action, legal_actions
from engine.cards import GUESSABLE_TYPES, Card, Guard, Prince, Princess
from engine.strategy import PlanningStrategy
from engine.view import PlayerView


class CardCounterV3(PlanningStrategy):
    # Which facts it uses (see bots/knowledge.py). All off: only the face-up
    # cards count, like FastCardCounterV2.
    private_knowledge = False  # my Priest looks, my own King swaps
    missed_guesses = False  # a wrong Guard guess rules that card out

    def __init__(self) -> None:
        self.id = "CardCounterV3"
        self.family, self.version = "Card Counter", "v3"
        self.name = "Card Counter Bot v3"
        self.description = "Card Counter Bot v2's choices, but it lists every legal move first and then picks one."

    def decide(self, view: PlayerView) -> Action:
        knowledge = Knowledge.from_view(view, private=self.private_knowledge, missed_guesses=self.missed_guesses)
        odds = hand_odds(view, knowledge.possible)
        moves = self.sensible(view, legal_actions(view), odds)
        return self.pick(view, moves, odds)

    def sensible(self, view: PlayerView, moves: list[Action], odds: Odds) -> list[Action]:
        """The moves left after dropping the ones it never makes."""
        moves = unless_none_left(moves, lambda m: m.card is not Princess)
        moves = unless_none_left(moves, lambda m: not (
            m.card is Prince and m.target == view.seat and kept(view, m.card) is Princess
        ))
        return [m for m in moves if m.card is not Guard or m.guess in best_guesses(odds, m.target)]

    def pick(self, view: PlayerView, moves: list[Action], odds: Odds) -> Action:
        """A random card, then a random target for it, then a random guess."""
        card = random.choice(list(dict.fromkeys(m.card for m in moves)))
        moves = [m for m in moves if m.card is card]
        target = random.choice(list(dict.fromkeys(m.target for m in moves)))
        return random.choice([m for m in moves if m.target == target])


# ----- helpers for this bot and the ones built on it -----

def unless_none_left(moves: list[Action], keep: Callable[[Action], bool]) -> list[Action]:
    """The moves for which `keep` is true; all of them if that leaves none."""
    return [m for m in moves if keep(m)] or moves


def kept(view: PlayerView, card: type[Card]) -> type[Card]:
    """The card left in my hand when I play `card`."""
    hand = [type(c) for c in view.hand]
    hand.remove(card)
    return hand[0]


def best_guesses(odds: Odds, seat: int | None) -> list[type[Card]]:
    """The likeliest guessable cards in `seat`'s hand. Any guess if none is
    possible (only Guards left unseen)."""
    assert seat is not None
    chances = {t: p for t, p in odds[seat].items() if t is not Guard and p > 0}
    if not chances:
        return list(GUESSABLE_TYPES)
    best = max(chances.values())
    return [t for t, p in chances.items() if p == best]
