from __future__ import annotations

from bots.bot_card_counter import FastCardCounterV2
from bots.knowledge import Knowledge
from engine.cards import Card
from engine.view import PlayerView


class PriestKnowledge(FastCardCounterV2):
    """FastCardCounterV2 that remembers what its Priest saw (and what its own
    King swaps moved), but only uses it for its Guard guesses, after it has
    already picked the Guard at random."""

    def __init__(self) -> None:
        super().__init__()
        self.id = "PriestKnowledge"
        self.family, self.version = "Priest Knowledge", "v1"
        self.name = "Priest Knowledge Bot"
        self.description = "Uses Priest seen info to confirm kills."
        self.debug = False

    def possible_cards(self, view: PlayerView) -> dict[int, set[type[Card]]]:
        """A card I saw with a Priest stays known until its holder may have played
        it, redrew it (Prince) or swapped it (King): bots/knowledge.py, private."""
        return {seat: set(types) for seat, types in Knowledge.from_view(view, private=True).possible.items()}
