"""The /ws/play page: full games run through the WebSocket, and the human
never receives information they couldn't legitimately have."""
import random
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import server
from bots import RandomChoice
from lln import parse_lln, to_lln
from stats.sim import simulate
from lln.writer import generate_turn_line


@pytest.fixture(autouse=True)
def no_pacing(monkeypatch):
    monkeypatch.setattr(server, "PACE", {})
    monkeypatch.setattr(server, "PACE_YOUR_TURN_START", 0)


def play_game(rng: random.Random, reveal: bool = False, config: dict | None = None) -> list[dict]:
    """Play one game, answering every prompt with a random legal choice."""
    msgs = []
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        if reveal:
            ws.send_json({"type": "reveal", "on": True})
            ws.receive_json()
        ws.send_json({"type": "new_game", "config": config})
        while True:
            msg = ws.receive_json()
            msgs.append(msg)
            if msg["type"] == "prompt":
                p = msg["prompt"]
                legal = [i for i in range(len(p["options"])) if p["kind"] != "card" or p["playable"][i]]
                ws.send_json({"type": "choice", "index": rng.choice(legal)})
            if msg["type"] == "error":
                pytest.fail(msg["message"])
            if msg["type"] == "game_end":
                return msgs


def test_games_complete():
    rng = random.Random(0)
    for _ in range(5):
        msgs = play_game(rng)
        assert msgs[-1]["type"] == "game_end"
        assert any(m["type"] == "prompt" for m in msgs)


def assert_hidden(msg: dict) -> None:
    """msg holds nothing the human seat (or a spectator) couldn't know."""
    table = msg.get("table")
    if table is None:
        return
    you = table["youSeat"]
    assert table["burn"] is None
    if not table["showdown"]:
        for p in table["players"]:
            if p["seat"] != you:
                assert all(c is None for c in p["hand"])
    if msg["type"] in ("turn_start", "turn_end"):
        if msg["seat"] != you:
            assert msg["held"] is None and msg["drawn"] is None and msg["seen"] is None
        if msg["target"] != you:
            assert msg["redrawn"] is None
        if you not in (msg["seat"], msg["target"]):
            assert msg["given"] is None and msg["received"] is None


def test_nothing_hidden_leaks():
    rng = random.Random(1)
    for _ in range(5):
        for msg in play_game(rng):
            assert_hidden(msg)


def test_reveal_resends_the_history_seen_the_new_way():
    """Toggling reveal resends every event so far (for the log): all visible
    when on, redacted exactly like live messages when off."""
    rng = random.Random(5)
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "new_game", "config": None})
        events, toggles, histories = 0, [True, False], []
        while True:
            msg = ws.receive_json()
            if msg["type"] == "error":
                pytest.fail(msg["message"])
            if msg["type"] == "game_end":
                break
            if msg["type"] == "table":
                histories.append(msg["history"])
                continue
            if msg["type"] not in ("prompt", "status"):
                events += 1
                if toggles and events in (30, 60):
                    ws.send_json({"type": "reveal", "on": toggles.pop(0)})
            if msg["type"] == "prompt":
                p = msg["prompt"]
                legal = [i for i in range(len(p["options"])) if p["kind"] != "card" or p["playable"][i]]
                ws.send_json({"type": "choice", "index": rng.choice(legal)})

    revealed, hidden = histories
    assert revealed[0]["type"] == "game_start" and len(revealed) >= 30
    assert any(h["table"]["burn"] for h in revealed)  # everything shows
    assert any(h.get("drawn") for h in revealed if h["type"] == "turn_start" and h["seat"] != h["table"]["youSeat"])
    for h in hidden:
        assert_hidden(h)


def test_reveal_shows_everything():
    msgs = play_game(random.Random(2), reveal=True)
    assert any(m.get("table", {}).get("burn") for m in msgs)
    turns = [m for m in msgs if m["type"] == "turn_start"]
    assert all(m["drawn"] is not None for m in turns)


def test_cards_are_ids():
    ids = {"guard", "priest", "baron", "handmaid", "prince", "king", "countess", "princess", None}
    for msg in play_game(random.Random(3)):
        if msg["type"] in ("turn_start", "turn_end"):
            assert {msg[k] for k in ("held", "drawn", "played", "guess", "seen", "discarded", "redrawn", "given", "received", "revealed")} <= ids
        if msg["type"] == "showdown":
            assert set(msg["contender_hands"].values()) <= ids


CONFIG = {
    "name": "Test Table",
    "you": "Me",
    "seat": 0,
    "opponents": [
        {"name": "Ann", "bot": "CardCounter"},
        {"name": "Ben", "bot": "NoPrincess"},
        {"name": "Cat", "bot": "RandomChoice"},
    ],
    "targetRoundWins": 1,
    "speed": "fast",
    "deckSeed": "abc",
    "visibility": "public",
}


def test_bot_list():
    bots = TestClient(server.app).get("/api/bots").json()
    ids = [b["id"] for b in bots]
    assert {"RandomChoice", "NoPrincess", "CardCounter"} <= set(ids)
    assert "TerminalPlayer" not in ids  # needs a human at the terminal
    assert all(b["name"] and b["description"] and b["family"] for b in bots)
    by_id = {b["id"]: b for b in bots}
    assert by_id["FastCardCounterV2"]["family"] == by_id["CardCounter"]["family"] == "Card Counter"
    assert all(b["listed"] for b in bots)  # listed = False hides a bot; none does for now


def test_config_is_applied():
    msgs = play_game(random.Random(4), config=CONFIG)
    table = msgs[-1]["table"]
    assert table["name"] == "Test Table" and table["visibility"] == "public"
    assert table["youSeat"] == 0 and table["winsNeeded"] == 1
    players = table["players"]
    assert [p["name"] for p in players] == ["Me", "Ann", "Ben", "Cat"]
    assert players[1]["strategy"] == "Card Counter Bot"
    assert msgs[-1]["scores"][str(msgs[-1]["winner"])] == 1


def test_bad_config_is_rejected():
    bad = {**CONFIG, "opponents": [{"name": "Me", "bot": "RandomChoice"}] * 3}
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()
        ws.send_json({"type": "new_game", "config": bad})
        msg = ws.receive_json()
        assert msg["type"] == "error" and "different name" in msg["message"]
        ws.send_json({"type": "new_game", "config": {**CONFIG, "opponents": [{"name": "X", "bot": "Nope"}]}})
        assert ws.receive_json()["type"] == "error"


WATCH = {
    "mode": "watch",
    "name": "Bot Court",
    "players": [
        {"name": "Ann", "bot": "CardCounter"},
        {"name": "Ben", "bot": "NoPrincess"},
        {"name": "Cat", "bot": "RandomChoice"},
        {"name": "Dan", "bot": "RandomChoice"},
    ],
    "targetRoundWins": 1,
    "speed": "fast",
    "reveal": False,
}


def watch_game(config: dict) -> list[dict]:
    msgs = []
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "new_game", "config": config})
        while True:
            msg = ws.receive_json()
            msgs.append(msg)
            assert msg["type"] not in ("prompt", "error"), msg
            if msg["type"] == "game_end":
                return msgs


def test_watch_plays_four_bots_without_prompts():
    msgs = watch_game(WATCH)
    table = msgs[-1]["table"]
    assert table["youSeat"] is None
    assert [p["name"] for p in table["players"]] == ["Ann", "Ben", "Cat", "Dan"]


def test_watching_shows_only_public_info_unless_revealed():
    for msg in watch_game(WATCH):
        table = msg.get("table")
        if table and not table["showdown"]:
            assert all(c is None for p in table["players"] for c in p["hand"])
        if msg["type"] in ("turn_start", "turn_end"):
            assert msg["held"] is None and msg["drawn"] is None and msg["seen"] is None
    revealed = watch_game({**WATCH, "reveal": True})
    assert any(m["type"] == "turn_start" and m["drawn"] is not None for m in revealed)


def test_watch_needs_four_bots():
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()
        ws.send_json({"type": "new_game", "config": {**WATCH, "players": WATCH["players"][:3]}})
        msg = ws.receive_json()
        assert msg["type"] == "error" and "four bots" in msg["message"]


def test_turns_carry_their_lln_line():
    """turn_end and turn_skipped carry the turn's long-form LLN line, e.g. '3.2. g1:H'."""
    msgs = play_game(random.Random(4))
    turns = [m for m in msgs if m["type"] in ("turn_end", "turn_skipped")]
    assert turns
    for m in turns:
        prefix = f"{m['cycle']}.{m['seat'] + 1}. "
        assert m["lln"].startswith(prefix)
        assert (m["lln"] == prefix + "-") == (m["type"] == "turn_skipped")


def test_speed_can_change_mid_game():
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "new_game", "config": {"mode": "watch", "players": [{"bot": "RandomChoice"}] * 4}})
        ws.send_json({"type": "speed", "speed": "fast"})
        ws.send_json({"type": "speed", "speed": "warp"})  # ignored
        while ws.receive_json()["type"] != "game_end":
            pass


def test_back_returns_to_picking_a_card():
    """'Back' on a target or guess prompt asks for a card again; on a card prompt it does nothing."""
    rng = random.Random(7)
    backed = {"target": 0, "guess": 0}
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        bots = [{"name": n, "bot": "RandomChoice"} for n in ("Alice", "Bob", "Charlie")]
        ws.send_json({"type": "new_game", "config": {"opponents": bots, "targetRoundWins": 5}})
        last, last_was_back = None, False
        while True:
            msg = ws.receive_json()
            if msg["type"] == "error":
                pytest.fail(msg["message"])
            if msg["type"] == "game_end":
                break
            if msg["type"] != "prompt":
                continue
            p = msg["prompt"]
            if last in ("target", "guess") and last_was_back:
                assert p["kind"] == "card"  # straight back to the hand
            last_was_back = False
            if p["kind"] == "card":
                assert not p.get("cancellable")
                ws.send_json({"type": "cancel"})  # ignored
            elif backed[p["kind"]] < 3:
                assert p["cancellable"]
                backed[p["kind"]] += 1
                ws.send_json({"type": "cancel"})
                last, last_was_back = p["kind"], True
                continue
            legal = [i for i in range(len(p["options"])) if p["kind"] != "card" or p["playable"][i]]
            ws.send_json({"type": "choice", "index": rng.choice(legal)})
            last = p["kind"]
    assert backed["target"] == 3 and backed["guess"] >= 1


def test_burn_taken_only_by_a_prince_on_an_empty_deck():
    """burnTaken turns on exactly when a Prince's target draws the burned card (deck empty)."""
    rng = random.Random(11)
    flips = 0
    for _ in range(12):
        prev = None
        for msg in play_game(rng, reveal=True):
            table = msg.get("table")
            if table is None:
                continue
            if msg["type"] == "round_start":
                assert table["burnTaken"] is False
            elif prev is not None and table["burnTaken"] and not prev["burnTaken"]:
                flips += 1
                assert msg["type"] == "turn_end" and msg["played"] == "prince"
                assert prev["deckCount"] == 0 and msg["redrawn"] == table["burn"]
            prev = table
    assert flips > 0  # the case does come up


# --- replay: a game from LLN on the table --- #

EXAMPLE = (Path(__file__).resolve().parent.parent / "games" / "example_game_v1.5.lln").read_text(encoding="utf-8")


def replay_game(config: dict, end: str = "game_end") -> list[dict]:
    msgs = []
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "new_game", "config": {"mode": "replay", **config}})
        while True:
            msg = ws.receive_json()
            if msg["type"] == "status":
                continue
            msgs.append(msg)
            assert msg["type"] not in ("prompt", "error"), msg
            if msg["type"] == end:
                return msgs


def test_replay_plays_the_file_move_for_move():
    msgs = replay_game({"lln": EXAMPLE})
    played = [m["lln"] for m in msgs if m["type"] in ("turn_end", "turn_skipped")]
    (expected,) = parse_lln(EXAMPLE)
    assert played == [generate_turn_line(t) for r in expected.rounds for t in r.turns]
    assert msgs[-1]["winner"] == expected.winner
    assert msgs[-1]["table"]["youSeat"] is None


def test_replay_from_a_later_round_sends_the_earlier_ones_at_once():
    random.seed(3)
    players = {"Ann": RandomChoice(), "Ben": RandomChoice(), "Cat": RandomChoice(), "Dan": RandomChoice()}
    (game,) = simulate(1, players, target_round_wins=2)
    assert len(game.rounds) >= 3
    msgs = replay_game({"lln": "\n".join(to_lln([game])), "startRound": 2})
    assert msgs[0]["type"] == "catch_up"
    earlier = msgs[0]["history"]
    assert earlier[0]["type"] == "game_start" and earlier[-1]["type"] == "round_end"
    assert {m["table"]["round"] for m in earlier} == {0, 1}
    assert msgs[1]["type"] == "round_start" and msgs[1]["number"] == 2


def test_a_draft_replay_stops_where_the_moves_do():
    draft = """[Version: 1.5]
[Seat 1: Alice, CardCounter]
[Seat 2: Bob, RandomChoice]
[Seat 3: Charlie, NoPrincess]
[Seat 4: Diane, RandomChoice]
[Game: 1]
[Round: 1]
[Deck: gQgpBHgggpBHPPKC]
1. Q#
"""
    msgs = replay_game({"lln": draft}, end="replay_end")
    assert [m["lln"] for m in msgs if m["type"] == "turn_end"] == ["1.2. Q#"]
    assert msgs[-1]["table"]["players"][1]["rejected"]
    assert msgs[-1]["table"]["players"][1]["strategy"] == "Random Bot"  # the bot's name, not its id


@pytest.mark.parametrize(
    "config, message",
    [
        ({"lln": ""}, "No LLN"),
        ({"lln": "[Version: 1.5]\n[Game: 1]\n"}, "line"),
        ({"lln": EXAMPLE, "game": 7}, "no game 7"),
        ({"lln": EXAMPLE, "startRound": 99}, "rounds 1 to"),
    ],
)
def test_bad_replays_are_rejected(config, message):
    with TestClient(server.app).websocket_connect("/ws/play") as ws:
        ws.receive_json()
        ws.send_json({"type": "new_game", "config": {"mode": "replay", **config}})
        msg = ws.receive_json()
        assert msg["type"] == "error" and message in msg["message"]


def test_lln_check_reports_the_line_of_the_first_problem():
    client = TestClient(server.app)
    ok = client.post("/api/lln/check", json={"text": EXAMPLE}).json()
    assert ok["error"] is None and ok["complete"] and ok["games"][0]["rounds"][0]["burn"]
    bad = client.post("/api/lln/check", json={"text": EXAMPLE.replace("[Round: 1]", "[Round: x]")}).json()
    assert bad["error"]["line"] and "number" in bad["error"]["message"]
