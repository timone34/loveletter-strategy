from __future__ import annotations

from typing import TYPE_CHECKING

from .actions import Action
from .cards import Baron, Card, Guard, King, Priest, Prince

if TYPE_CHECKING:
    from .player import Player
    from .view import PlayerView


class Strategy:
    def __init__(self):
        self.id = "Strategy"
        self.name = "Base Strategy"
        self.description = "This Strategy forms the base of all strategies."

    def choose_card(self, player: Player, playable: list[Card]) -> Card:
        raise NotImplementedError("Base Strategy should not be instanced")

    # router: Card.resolve calls this, bots usually override the hooks below instead
    def choose_target(self, player: Player, card: Card, targets: list[Player]) -> Player:
        if isinstance(card, Guard):  return self.choose_guard_target(player, targets)
        if isinstance(card, Priest): return self.choose_priest_target(player, targets)
        if isinstance(card, Baron):  return self.choose_baron_target(player, targets)
        if isinstance(card, Prince): return self.choose_prince_target(player, targets)
        if isinstance(card, King):   return self.choose_king_target(player, targets)
        raise NotImplementedError("Base Strategy should not be instanced")

    def choose_guard_target(self, player: Player, targets: list[Player]) -> Player:  raise NotImplementedError("Base Strategy should not be instanced")
    def choose_priest_target(self, player: Player, targets: list[Player]) -> Player: raise NotImplementedError("Base Strategy should not be instanced")
    def choose_baron_target(self, player: Player, targets: list[Player]) -> Player:  raise NotImplementedError("Base Strategy should not be instanced")
    def choose_prince_target(self, player: Player, targets: list[Player]) -> Player: raise NotImplementedError("Base Strategy should not be instanced")
    def choose_king_target(self, player: Player, targets: list[Player]) -> Player:   raise NotImplementedError("Base Strategy should not be instanced")

    def guard_guess(self, player: Player, target: Player) -> Card:
        raise NotImplementedError("Base Strategy should not be instanced")


class PlanningStrategy(Strategy):
    """A Strategy that decides its whole turn at once: write decide(), which gets
    the view and returns one Action (card, target and guess together, e.g. one
    of actions.legal_actions(view)).

    The engine still asks its questions one by one (card, then target, then
    guess, from inside the card's effect); they're answered from the plan made
    in choose_card. A plan the engine doesn't allow raises a ValueError."""

    plan: Action | None = None

    def decide(self, view: PlayerView) -> Action:
        raise NotImplementedError("PlanningStrategy should not be instanced")

    def choose_card(self, player: Player, playable: list[Card]) -> Card:
        assert player.view is not None
        self.plan = self.decide(player.view)
        for card in playable:
            if type(card) is self.plan.card:
                return card
        raise ValueError(f"{self.name} planned to play a {self.plan.card.name}, which it can't play")

    def choose_target(self, player: Player, card: Card, targets: list[Player]) -> Player:
        assert self.plan is not None and self.plan.card is type(card)
        for target in targets:
            if target.seat == self.plan.target:
                return target
        raise ValueError(f"{self.name} planned an illegal target for the {card.name}: seat {self.plan.target}")

    def guard_guess(self, player: Player, target: Player) -> Card:
        assert self.plan is not None
        if self.plan.guess is None:
            raise ValueError(f"{self.name} planned a Guard without a guess")
        return self.plan.guess()
