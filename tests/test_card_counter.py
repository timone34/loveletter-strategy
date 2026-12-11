"""The joint hand odds (bots/odds.py, used by FastCardCounterV2 and up) must be
exactly CardCounterV2's: the original, slow way of working them out (slow_hand_odds)."""
from __future__ import annotations

import pytest

from bots import CardCounter, FastCardCounterV2, RandomChoice
from bots.bot_card_counter import slow_hand_odds
from bots.bot_priest_knowledge import PriestKnowledge
from bots.odds import opponent_seats
from engine.cards import CARD_TYPES, Baron, Card
from stats import iter_games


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
