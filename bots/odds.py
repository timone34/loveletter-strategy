"""Card counting: which cards I haven't seen, and the odds on each opponent's hand.

    possible = Knowledge.from_view(view).possible  # bots/knowledge.py
    odds = hand_odds(view, possible)
    odds[seat][Prince]  # the chance that `seat` holds a Prince

`possible` says which types each opponent *could* hold (yes/no facts); the odds
combine that with how many of each type are still unseen. Shared by the card
counter bots (FastCardCounterV2 and up).
"""
from __future__ import annotations

import itertools
from collections import Counter
from collections.abc import Collection, Mapping
from typing import TYPE_CHECKING

from engine.cards import CARD_TYPES, Card
from engine.deck import Deck

if TYPE_CHECKING:
    from engine.view import PlayerView


FULL = Counter(type(c) for c in Deck().cards)  # how many of each type the deck holds

Odds = dict[int, dict[type[Card], float]]  # seat -> card type -> chance


def unseen(view: PlayerView) -> Counter[type[Card]]:
    """Every card I haven't seen: the full deck minus my hand and all discards.
    (The opponents' hands, the deck and the burned card.)"""
    counts = FULL.copy()
    for card in view.hand:
        counts[type(card)] -= 1
    for player in view.players:
        for card in player.discards:
            counts[type(card)] -= 1
    return counts


def opponent_seats(view: PlayerView) -> list[int]:
    """Everyone still in except me (protected players too)."""
    return [p.seat for p in view.players if p.seat != view.seat and not p.rejected]


def hand_odds(view: PlayerView, possible: Mapping[int, Collection[type[Card]]]) -> Odds:
    """The chance of each card type in each opponent's hand, for the opponents
    in `possible`. Card types with no chance are left out; the rest are in
    CARD_TYPES order (the order decides ties, e.g. in a Guard guess).

    While nobody is narrowed down (all types possible for everyone), each opponent
    simply holds a random one of the unseen cards. Otherwise every combination of
    cards the opponents could hold is weighted by how many ways the unseen cards
    allow it (CardCounterV2's loop; tests/test_card_counter.py checks they agree).
    """
    if any(len(types) != len(CARD_TYPES) for types in possible.values()):
        return _narrowed_hand_odds(view, possible)

    unseen_cards = unseen(view)
    number_unseen_cards = sum(unseen_cards.values())
    odds = {
        card_type: unseen_cards[card_type] / number_unseen_cards
        for card_type in CARD_TYPES if unseen_cards[card_type] > 0
    }
    return {seat: dict(odds) for seat in possible}


def _narrowed_hand_odds(view: PlayerView, possible: Mapping[int, Collection[type[Card]]]) -> Odds:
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
    return {
        seat: {card_type: totals[seat][card_type] / total_weight for card_type in CARD_TYPES if totals[seat][card_type] > 0}
        for seat in seats
    }
