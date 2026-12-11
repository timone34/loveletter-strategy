from __future__ import annotations

import itertools
import random
from collections import Counter
from collections.abc import Collection, Mapping
from typing import TYPE_CHECKING

from bots.bot_no_princess import NoPrincess
from bots.odds import hand_odds as joint_hand_odds, opponent_seats, unseen
from engine.cards import *

if TYPE_CHECKING:
    from engine.view import PlayerView


class CardCounter(NoPrincess):
    def __init__(self) -> None:
        self.id = "CardCounter"
        self.family, self.version = "Card Counter", "v1"
        self.name = "Card Counter Bot"
        self.description = "This bot keeps track of how many cards are still unknown to it."

    def hand_odds(self, view: PlayerView) -> dict[int, dict[type[Card], float]]:
        unseen_cards = unseen(view)
        pool = {
            card_type: unseen_cards[card_type]
            for card_type in CARD_TYPES if unseen_cards[card_type] > 0
        }
        number_unseen_cards = sum(pool.values()) # including Guard cards, so true odds
        odds: dict[type[Card], float] = {
            card_type: count / number_unseen_cards for card_type, count in pool.items()
        }
        return {s: dict(odds) for s in opponent_seats(view)}

    def guard_guess(self, player, target):
        assert player.view is not None

        odds = {
            card_type: p
            for card_type, p in self.hand_odds(player.view)[target.seat].items()
            if card_type is not Guard and p > 0
        }
        if not odds: return random.choice(GUESSABLE_TYPES)()

        highest_odds = max(odds.values())
        most_likely_types = [card_type for card_type, p in odds.items() if p == highest_odds]
        return random.choice(most_likely_types)()


def slow_hand_odds(view: PlayerView, possible: Mapping[int, Collection[type[Card]]]) -> dict[int, dict[type[Card], float]]:
    """Every combination of cards the opponents could hold, weighted by how many
    ways the unseen cards allow it. Always the full loop, never a shortcut."""
    seats = list(possible)
    unseen_cards = unseen(view)

    totals: dict[int, Counter[type[Card]]] = {s: Counter() for s in seats}
    total_weight = 0

    for combination in itertools.product(*(sorted(possible[s], key=lambda t: t.value) for s in seats)):
        remaining = unseen_cards.copy()
        weight = 1
        for card_type in combination:
            weight *= max(remaining[card_type], 0)
            remaining[card_type] -= 1
        if weight == 0:
            continue
        total_weight += weight
        for seat, card_type in zip(seats, combination):
            totals[seat][card_type] += weight

    if total_weight == 0:
        return {seat: {} for seat in seats}
    return {seat: {card_type: w / total_weight for card_type, w in totals[seat].items()} for seat in seats}


class CardCounterV2(CardCounter):
    """The joint odds the slow way: slow_hand_odds loops over every combination
    of hands, every turn. Plays exactly like CardCounter and FastCardCounterV2.

    Kept as a bot for two things: the reference that FastCardCounterV2's odds
    are checked against (tests/test_card_counter.py), and a yardstick for think
    time: a bot that narrows hands down shouldn't think longer than this one
    did (its think time per cycle on the Performance page)."""

    def __init__(self) -> None:
        self.id = "CardCounterV2"
        self.family, self.version = "Card Counter", "v2 (slow)"
        self.name = "Card Counter Bot v2"
        self.description = "Works out the odds jointly over all opponents, the slow way: every possible combination of hands, every turn."

    def possible_cards(self, view: PlayerView) -> dict[int, set[type[Card]]]:
        return {seat: set(CARD_TYPES) for seat in opponent_seats(view)}

    def hand_odds(self, view: PlayerView) -> dict[int, dict[type[Card], float]]:
        return slow_hand_odds(view, self.possible_cards(view))


class FastCardCounterV2(CardCounter):
    """CardCounter with the odds worked out jointly over all opponents
    (bots/odds.py), from which cards each one could hold (possible_cards).

    Here everyone could hold anything, and then the joint odds are just
    CardCounter's count / number of unseen cards, so it plays exactly like
    CardCounter. It matters for subclasses that narrow someone down in
    possible_cards (e.g. PriestKnowledge). CardCounterV2 works out the same odds
    the slow way.
    """

    def __init__(self) -> None:
        self.id = "FastCardCounterV2"
        self.family, self.version = "Card Counter", "v2"
        self.name = "Fast Card Counter Bot v2"
        self.description = "Works out the odds jointly over all opponents: the base for bots that know more about a hand."

    def possible_cards(self, view: PlayerView) -> dict[int, set[type[Card]]]:
        return {seat: set(CARD_TYPES) for seat in opponent_seats(view)}

    def hand_odds(self, view: PlayerView) -> dict[int, dict[type[Card], float]]:
        return joint_hand_odds(view, self.possible_cards(view))
