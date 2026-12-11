"""Planning a whole turn at once: legal_actions, PlanningStrategy and CardCounterV3."""
from __future__ import annotations

import random

from bots import CardCounterV3, FastCardCounterV2, RandomChoice
from bots.bot_card_counter_v3 import kept
from engine import Action, PlanningStrategy, Strategy, legal_actions
from engine.cards import GUESSABLE_TYPES, Guard, Prince, Princess
from engine.view import PlayerView
from stats import iter_games, simulate


class CheckedLegal(PlanningStrategy):
    """Plays a random legal action, and checks legal_actions against what the
    engine allows: the same cards (Countess rule) and the same targets."""
    def __init__(self) -> None:
        self.id = "CheckedLegal"
        self.name = "Checked legal moves"
        self.checks = 0
        self.actions: list[Action] = []

    def decide(self, view):
        self.actions = legal_actions(view)
        assert len(set(self.actions)) == len(self.actions), "a move listed twice"
        return random.choice(self.actions)

    def choose_card(self, player, playable):
        card = super().choose_card(player, playable)
        assert {a.card for a in self.actions} == {type(c) for c in playable}
        return card

    def choose_target(self, player, card, targets):
        listed = {a.target for a in self.actions if a.card is type(card)}
        assert listed == {t.seat for t in targets}
        self.checks += 1
        return super().choose_target(player, card, targets)

    def guard_guess(self, player, target):
        guesses = {a.guess for a in self.actions if a.card is Guard and a.target == target.seat}
        assert guesses == set(GUESSABLE_TYPES)
        return super().guard_guess(player, target)


def test_legal_actions_are_the_engines_moves():
    bots = [CheckedLegal() for _ in range(4)]
    lineup: dict[str, Strategy] = dict(zip(("Ann", "Ben", "Cat", "Dan"), bots))
    for _ in iter_games(200, lineup, seed="legal"):
        pass
    assert sum(b.checks for b in bots) > 2000


def v2_moves(view: PlayerView) -> set[Action]:
    """Every move FastCardCounterV2 could make (with some chance), worked out
    the way V2 does it: card first, then target, then guess."""
    odds = FastCardCounterV2().hand_odds(view)
    playable = {a.card for a in legal_actions(view)}
    cards = (playable - {Princess}) or playable  # NoPrincessDumb
    others = [p.seat for p in view.players if p.seat != view.seat and not p.rejected]
    moves: set[Action] = set()
    for card in cards:
        if not card.targeted:
            moves.add(Action(card))
            continue
        targets = others
        if card is Prince and kept(view, card) is not Princess:  # NoPrincess
            targets = others + [view.seat]
        for target in targets:
            if card is not Guard:
                moves.add(Action(card, target))
                continue
            chances = {t: p for t, p in odds[target].items() if t is not Guard and p > 0}  # CardCounter
            best = max(chances.values(), default=0)
            moves |= {Action(card, target, t) for t in (GUESSABLE_TYPES if not chances else [t for t, p in chances.items() if p == best])}
    return moves


class CheckedV3(CardCounterV3):
    """CardCounterV3 that checks its options against FastCardCounterV2's every turn."""
    def __init__(self) -> None:
        super().__init__()
        self.checks = 0

    def pick(self, view, moves, odds):
        assert set(moves) == v2_moves(view)
        self.checks += 1
        return super().pick(view, moves, odds)


def test_card_counter_v3_has_v2s_options():
    bot = CheckedV3()
    lineup = {"Ann": bot, "Ben": FastCardCounterV2(), "Cat": RandomChoice(), "Dan": CheckedV3()}
    for _ in iter_games(200, lineup, seed="v3"):
        pass
    assert bot.checks > 1000


def test_card_counter_v3_same_seed_same_games():
    lineup = {"Ann": CardCounterV3(), "Ben": FastCardCounterV2(), "Cat": RandomChoice(), "Dan": RandomChoice()}
    first = [g.winner for g in simulate(30, lineup, seed=7)]
    again = [g.winner for g in simulate(30, lineup, seed=7)]
    assert first == again
