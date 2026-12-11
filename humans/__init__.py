"""Strategies played by a person rather than a bot, so they stay out of bots/
(and out of the webapp's bot library).

    terminal.py   TerminalPlayer: you, in the terminal (see main.py)

The webapp's seat for a person in the browser is Web_Strategy in server.py.
"""
from .terminal import TerminalPlayer

__all__ = ["TerminalPlayer"]
