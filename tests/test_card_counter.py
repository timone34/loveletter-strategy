"""The joint hand odds (bots/odds.py, used by FastCardCounterV2 and up) must be
exactly CardCounterV2's: the original, slow way of working them out, kept here
as the reference."""
from __future__ import annotations

import itertools
from collections import Counter
from collections.abc import Collection, Mapping

import pytest

from bots import CardCounter, FastCardCounterV2, RandomChoice
from bots.bot_priest_knowledge import PriestKnowledge
from bots.odds import opponent_seats, unseen
from engine.cards import CARD_TYPES, Baron, Card
from engine.view import PlayerView
from stats import iter_games


def slow_hand_odds(view: PlayerView, possible: Mapping[int, Collection[type[Card]]]) -> dict[int, dict[type[Card], float]]:
    """CardCounterV2.hand_odds: every combination of cards the opponents could
    hold, weighted by how many ways the unseen cards allow it."""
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


def assert_same_odds(fast: dict[int, dict[type[Card], float]], slow: dict[int, dict[type[Card], float]]) -> None:
    assert fast.keys() == slow.keys()
    for seat in fast:
        assert fast[seat].keys() == slow[seat].keys()
        for card_type, p in fast[seat].items():
            assert p == pytest.approx(slow[seat][card_type], abs=1e-12)


class CheckedOdds(PriestKnowledge):
    """Plays like PriestKnowledge (so some hands are narrowed down), and compares
    its fast odds with the slow ones every turn."""
    def __init__(self) -> None:
        super().__init__()
        self.id = "CheckedOdds"
        self.checks = 0

    def choose_card(self, player, playable):
        view = player.view
        assert view is not None
        assert_same_odds(self.hand_odds(view), slow_hand_odds(view, self.possible_cards(view)))
        self.checks += 1
        return super().choose_card(player, playable)


def test_fast_odds_are_card_counter_v2_odds():
    bot = CheckedOdds()
    lineup = {"Ann": bot, "Ben": FastCardCounterV2(), "Cat": RandomChoice(), "Dan": RandomChoice()}
    for _ in iter_games(100, lineup, seed="odds"):
        pass
    assert bot.checks > 500


class Narrowed(FastCardCounterV2):
    """Narrows every opponent to 'anything but a Baron', so the loop is used."""
    def __init__(self) -> None:
        super().__init__()
        self.checks = 0

    def possible_cards(self, view):
        return {seat: types - {Baron} for seat, types in super().possible_cards(view).items()}

    def choose_card(self, player, playable):
        view = player.view
        assert view is not None
        assert self.hand_odds(view) == slow_hand_odds(view, self.possible_cards(view))
        self.checks += 1
        return super().choose_card(player, playable)


def test_narrowed_hand_odds_is_card_counter_v2_loop():
    bot = Narrowed()
    for _ in iter_games(30, {"Ann": bot, "Ben": Narrowed(), "Cat": RandomChoice(), "Dan": RandomChoice()}, seed="narrowed"):
        pass
    assert bot.checks > 100


class CheckedCount(CardCounter):
    """CardCounter, checking every turn that its simple count is the joint odds
    when nobody is narrowed down (why CardCounter and FastCardCounterV2 play alike)."""
    def __init__(self) -> None:
        super().__init__()
        self.checks = 0

    def choose_card(self, player, playable):
        view = player.view
        assert view is not None
        everything = {seat: CARD_TYPES for seat in opponent_seats(view)}
        assert_same_odds(self.hand_odds(view), slow_hand_odds(view, everything))
        self.checks += 1
        return super().choose_card(player, playable)


def test_simple_count_is_the_joint_odds():
    bot = CheckedCount()
    for _ in iter_games(30, {"Ann": bot, "Ben": FastCardCounterV2(), "Cat": RandomChoice(), "Dan": RandomChoice()}, seed="count"):
        pass
    assert bot.checks > 100
