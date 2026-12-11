"""The bots, one file per family, plus what they share.

    bot_random.py            RandomChoice
    bot_no_princess.py       NoPrincessDumb, NoPrincess
    bot_card_counter.py      CardCounter, CardCounterV2, FastCardCounterV2
    bot_priest_knowledge.py  PriestKnowledge
    bot_card_counter_v3.py   CardCounterV3: plans the whole turn at once, the base for new bots
    bot_terminal.py          TerminalPlayer: you, in the terminal

    knowledge.py             Knowledge: which cards each opponent could hold (yes/no facts)
    odds.py                  card counting: unseen cards and the odds on each hand

The bots before CardCounterV3 answer the engine's questions one at a time
(engine.Strategy); they're the ladder's record, so leave their play as it is.
New bots subclass engine.PlanningStrategy and write decide(view) -> Action.
Inside this folder, import a bot from its own file (bots.bot_random), not from
the package, so the order of the imports below doesn't matter.
"""
import importlib
import pkgutil

from engine import Strategy

from .bot_random import RandomChoice
from .bot_no_princess import NoPrincess, NoPrincessDumb
from .bot_card_counter import CardCounter, CardCounterV2, FastCardCounterV2
from .bot_priest_knowledge import PriestKnowledge
from .bot_card_counter_v3 import CardCounterV3
from .bot_terminal import TerminalPlayer

# The order here is the order bots are listed in (e.g. the webapp's picker).
__all__ = [
  "RandomChoice",
  "NoPrincessDumb",
  "NoPrincess",
  "CardCounter",
  "CardCounterV2",
  "FastCardCounterV2",
  "PriestKnowledge",
  "CardCounterV3",
  "TerminalPlayer",
]


def available_bots() -> dict[str, type[Strategy]]:
    """Every bot in this folder, by strategy id: the names in __all__ first,
    then any bot file that isn't exported yet. Strategies that need a human
    (human = True, e.g. TerminalPlayer) are left out."""
    exported = [globals()[name] for name in __all__]
    found: list[type] = []
    for info in pkgutil.iter_modules(__path__):
        module = importlib.import_module(f"{__name__}.{info.name}")
        found += [
            obj for obj in vars(module).values()
            if isinstance(obj, type) and issubclass(obj, Strategy)
            and obj.__module__ == module.__name__ and obj not in exported
        ]

    bots: dict[str, type[Strategy]] = {}
    for cls in exported + sorted(found, key=lambda c: c.__name__):
        if getattr(cls, "human", False):
            continue
        bots[cls().id] = cls
    return bots
