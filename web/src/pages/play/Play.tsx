import { Badge } from "@/components/ui/badge";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ThemeMenu } from "@/components/Header";
import { CARD_BY_ID } from "../../components/cardData";

import { PlayerSeat, type SeatVariant } from "./components/PlayerSeat";
import { DeckPile } from "./components/DeckPile";
import { TableTalk } from "./components/TableTalk";
import { TableControls } from "./components/TableControls";
import { ActionLog } from "./components/ActionLog";
import { CheatSheet } from "./components/CheatSheet";
import { FlightLayer } from "./motion/FlightLayer";
import { isLogged, useGame } from "./useGame";
import { useBrowse } from "./useBrowse";
import { useFullscreen } from "./useFullscreen";
import { botsAtTable, loadConfig, saveConfig, type Speed } from "./config";
import type { PlayerView } from "./types";

const CHEAT_KEY = "loveletter.cheatSheet"; // remembers whether the cheat sheet is open

export default function Play() {
  const game = useGame();
  const { prompt, status, feed } = game;
  const navigate = useNavigate();
  const location = useLocation();

  // the settings from the setup page (/new); "New game" reuses them, with the speed chosen here
  const [config] = useState(loadConfig);
  const [speed, setSpeed] = useState<Speed>(config.speed);
  const newGame = useCallback(() => game.newGame({ ...config, speed }), [game, config, speed]);
  const changeSpeed = (s: Speed) => {
    setSpeed(s);
    game.setSpeed(s);
    saveConfig({ ...config, speed: s });
  };

  // arriving from the setup page's "Sit down": start as soon as we're connected
  const autoStart = useRef(location.state?.start === true);
  useEffect(() => {
    if (status.connected && autoStart.current) {
      autoStart.current = false;
      game.newGame(config);
    }
  }, [status.connected, game, config]);

  // ----- Browsing the log (useBrowse.ts): which event is on the table, null = live ----- //
  const browse = useBrowse(feed, speed, game.flip);
  const view = browse.shown;
  const table = view !== null ? feed[view].table : game.table;
  const live = browse.live;
  const step = browse.stepLog;

  // ----- Panels and full screen ----- //
  const [cheatSheet, setCheatSheet] = useState(() => {
    try {
      return localStorage.getItem(CHEAT_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggleCheatSheet = useCallback(() => {
    setCheatSheet((open) => {
      try {
        localStorage.setItem(CHEAT_KEY, open ? "0" : "1");
      } catch {
        // not remembered; it still toggles
      }
      return !open;
    });
  }, []);

  const felt = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen();
  const replay = config.mode === "replay";
  const settings = useCallback(
    () => (replay ? navigate("/replay", { state: { keep: true } }) : navigate("/new", { state: { keep: true } })),
    [replay, navigate],
  );

  // Presentation mode (spectators only), for recording: no bars or side columns,
  // bigger cards and type. P (or Esc) leaves it; every other key still works.
  const [present, setPresent] = useState(false);
  const [presentHint, setPresentHint] = useState(false); // "P to leave", shown for a moment
  const togglePresent = useCallback(() => {
    setPresent((p) => !p);
    setPresentHint(true);
  }, []);
  useEffect(() => {
    if (!present) return;
    // type is in rem everywhere, so this makes every label on the table bigger
    document.documentElement.style.fontSize = "125%";
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [present]);
  useEffect(() => {
    if (!presentHint) return;
    const t = window.setTimeout(() => setPresentHint(false), 2500);
    return () => window.clearTimeout(t);
  }, [presentHint]);

  // ----- Seats ----- //
  // Playing: your seat is the big one at the bottom, the others across the top
  // in turn order. Watching (no seat of yours): every seat the same size, one
  // per corner, clockwise from bottom left, so no bot's view looks favoured.
  const watching = table ? table.youSeat === null : config.mode !== "play";
  const bottom = table?.youSeat ?? 0;
  const you = table && !watching ? table.players[bottom] : undefined;
  const opponents = table ? [...table.players.slice(bottom + 1), ...table.players.slice(0, bottom)] : [];
  const livePrompt = live ? prompt : null; // a past table can't be played on
  const cardPrompt = livePrompt?.kind === "card" ? livePrompt : null;
  const targetPrompt = livePrompt?.kind === "target" ? livePrompt : null;
  const onTarget = (seat: number) => {
    const i = targetPrompt?.options.indexOf(seat) ?? -1;
    return i >= 0 ? () => game.choose(i) : undefined;
  };
  const targetKey = (seat: number) => {
    const i = targetPrompt?.options.indexOf(seat) ?? -1;
    return i >= 0 ? i + 1 : undefined; // the number key that picks it (see Keyboard)
  };
  const winsNeeded = table?.winsNeeded ?? 3;
  const seat = (p: PlayerView, variant: SeatVariant, zoom: "down" | "up", className?: string) => (
    <div key={p.seat} className={className}>
      <PlayerSeat
        player={p}
        winsNeeded={winsNeeded}
        variant={variant}
        zoom={zoom}
        dealer={p.seat === table?.dealer}
        onTarget={onTarget(p.seat)}
        targetKey={targetKey(p.seat)}
      />
    </div>
  );

  // ----- Keyboard ----- //
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;

      const key = e.key.toLowerCase();
      const digit = Number(e.key);
      if (key === "arrowleft" || key === "arrowup") step(-1);
      else if (key === "arrowright" || key === "arrowdown") step(1);
      else if (key === "home") browse.goTo(feed.findIndex(isLogged) >= 0 ? feed.findIndex(isLogged) : null);
      else if (
        (key === "escape" || key === "backspace") &&
        livePrompt &&
        livePrompt.kind !== "card" &&
        livePrompt.cancellable
      )
        game.cancel();
      else if (key === "escape" && present) setPresent(false);
      else if (key === "p" && watching) togglePresent();
      else if (key === "end" || key === "escape") browse.goTo(null);
      else if (key === " " && status.running) game.togglePause();
      else if (key === "f") fullscreen.toggle();
      else if (key === "c") toggleCheatSheet();
      else if (key === "r" && status.connected) game.toggleReveal();
      else if (digit >= 1 && digit <= 9 && livePrompt) {
        // 1, 2, ...: the cards in your hand or the targets (the number on each seat's badge);
        // a Guard guess by the card's value (2 = Priest ... 8 = Princess)
        const i =
          livePrompt.kind === "guess"
            ? livePrompt.options.findIndex((id) => CARD_BY_ID[id].value === digit)
            : digit - 1;
        if (i < 0) return;
        if (i >= livePrompt.options.length) return;
        if (livePrompt.kind === "card" && !livePrompt.playable[i]) return;
        game.choose(i);
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, feed, status, game, fullscreen, toggleCheatSheet, livePrompt, browse, present, watching, togglePresent]);

  const caption = view !== null ? feed[view].caption : game.caption;

  // The row between the seats: what the table tells you on the left, the deck in
  // the middle, things to click on the right (TableTalk.tsx).
  const middle = (
    <div className="relative [grid-column:1/-1] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] place-items-center gap-x-10">
      <TableTalk
        table={table}
        caption={caption}
        prompt={livePrompt}
        status={status}
        winner={live ? game.winner : null}
        ended={live && game.ended}
        replay={replay}
        error={game.error}
        onChoose={game.choose}
        onCancel={game.cancel}
        onNewGame={newGame}
        onSettings={settings}
        opponents={botsAtTable(config).map((o) => o.name)}
        watching={watching}
        onResume={game.togglePause}
        onReconnect={game.reconnect}
        feed={live ? feed : []}
      />
      <div className="[grid-area:1/2]">
        {table && (
          <DeckPile
            count={table.deckCount}
            inRound={table.round > 0}
            burn={table.burn ?? null}
            burnTaken={table.burnTaken ?? false}
          />
        )}
      </div>
    </div>
  );

  return (
    // The whole window, no site header or footer: the table has its own bar.
    // --past-filter: the dimmed look of an earlier turn, shared with the
    // animations (FlightLayer, outside the felt) so ghosts and table match.
    <div className="flex h-svh min-h-[640px] flex-col [--past-filter:saturate(0.55)]">
      {present && presentHint && (
        <div className="pointer-events-none fixed top-4 left-1/2 z-40 -translate-x-1/2 animate-rise rounded-full bg-[rgb(20_22_14/80%)] px-4 py-1.5 text-label text-(--on-primary)">
          Presentation mode · P to leave
        </div>
      )}
      <header
        className={cn("flex h-14 flex-none items-center gap-4 border-b px-[clamp(20px,3vw,48px)]", present && "hidden")}
      >
        <Link to="/" className="text-small font-semibold whitespace-nowrap text-link" aria-label="Home">
          Love Letter Strategy
        </Link>
        <span className="h-5 w-px bg-border" />
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="truncate text-body font-semibold tracking-[-0.02em]">{table?.name ?? config.name}</h1>
          <span className="text-label whitespace-nowrap text-muted-foreground">
            {table && table.round > 0
              ? `Round ${table.round}`
              : replay
                ? "Replay"
                : watching
                  ? "Watching"
                  : "4 players"}
          </span>
        </div>

        {/* chips that don't fit are clipped, never wrapped onto a second line */}
        <div className="ml-auto flex min-w-0 shrink items-center gap-2 overflow-hidden">
          {table && (
            <>
              <Badge variant="outline">First to {table.winsNeeded}</Badge>
              {!watching && <Badge variant="outline">{table.visibility === "public" ? "Public" : "Private"}</Badge>}
              {replay && <Badge variant="outline">From LLN</Badge>}
              {!replay && config.deckSeed && <Badge variant="outline">Seed · {config.deckSeed}</Badge>}
            </>
          )}
        </div>
        <TableControls
          status={status}
          speed={speed}
          fullscreen={fullscreen.active}
          cheatSheet={cheatSheet}
          onNewGame={newGame}
          onSettings={settings}
          newGameLabel={replay ? "Replay again" : undefined}
          settingsLabel={replay ? "Edit LLN" : undefined}
          onPresent={watching ? togglePresent : undefined}
          onPause={game.togglePause}
          onReveal={game.toggleReveal}
          onSpeed={changeSpeed}
          onCheatSheet={toggleCheatSheet}
          onFullscreen={fullscreen.toggle}
        />
        <ThemeMenu />
      </header>

      {/* three columns: the cheat sheet (when open), the table, the log. The
          side columns stay as wide when empty, so the table stays centred. */}
      <main
        className={cn(
          "grid min-h-0 flex-1 gap-x-6 px-[clamp(20px,3vw,48px)] py-4",
          present
            ? "grid-cols-[minmax(0,1fr)] place-items-center py-6"
            : "grid-cols-[minmax(260px,1fr)_minmax(0,1200px)_minmax(300px,1fr)]",
        )}
      >
        <div className={cn("flex min-h-0 justify-end", present && "hidden")}>
          {cheatSheet && (
            <CheatSheet table={table} onClose={toggleCheatSheet} className="max-h-full w-full max-w-[320px]" />
          )}
        </div>

        <div
          ref={felt}
          className={cn(
            "felt grid min-h-0 gap-4 px-9 py-8",
            // card sizes: as big as designed on a tall window, smaller on a short one
            // (the 384px is everything around the cards: bars, padding, names)
            "[--opp-hand-w:clamp(56px,calc((100svh-384px)*0.164),84px)] [--opp-pile-w:clamp(48px,calc((100svh-384px)*0.137),70px)]",
            "[--you-hand-w:clamp(88px,calc((100svh-384px)*0.254),130px)] [--you-pile-w:clamp(68px,calc((100svh-384px)*0.196),100px)]",
            "[--corner-hand-w:clamp(70px,calc((100svh-384px)*0.2),112px)] [--corner-pile-w:clamp(56px,calc((100svh-384px)*0.16),90px)]",
            "[--deck-w:var(--opp-hand-w)]",
            // presenting: the whole window (16:9 at most), so the cards can be bigger
            present &&
              "h-full w-[min(100%,calc((100svh-48px)*16/9))] [--corner-hand-w:clamp(80px,calc((100svh-380px)*0.2),130px)] [--corner-pile-w:clamp(64px,calc((100svh-380px)*0.16),104px)] [--opp-hand-w:clamp(64px,calc((100svh-380px)*0.15),96px)]",
            watching ? "grid-cols-2 grid-rows-[auto_1fr_auto] gap-x-6" : "grid-rows-[auto_1fr_auto]",
            !live && "[filter:var(--past-filter)]",
          )}
        >
          {!live && (
            <button
              type="button"
              className="absolute top-0 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[rgb(250_250_246/40%)] bg-[rgb(20_22_14/70%)] px-3.5 py-1 text-label font-semibold text-(--on-primary) hover:bg-[rgb(20_22_14/90%)]"
              onClick={() => browse.goTo(null)}
            >
              Earlier in the game · back to live (End)
            </button>
          )}

          {watching && table ? (
            <>
              {seat(table.players[1], "corner", "down")}
              {seat(table.players[2], "corner", "down")}
              {middle}
              {seat(table.players[0], "corner", "up")}
              {seat(table.players[3], "corner", "up")}
            </>
          ) : (
            <>
              <div className="grid auto-cols-[minmax(0,1fr)] grid-flow-col items-start gap-5">
                {opponents.map((p) => seat(p, "opponent", "down"))}
              </div>
              {middle}
              {you && (
                <PlayerSeat
                  player={you}
                  winsNeeded={winsNeeded}
                  variant="you"
                  dealer={you.seat === table?.dealer}
                  onPickCard={cardPrompt ? game.choose : undefined}
                  pickable={cardPrompt?.playable}
                  picked={game.picked}
                  onTarget={onTarget(you.seat)}
                  targetKey={targetKey(you.seat)}
                />
              )}
            </>
          )}
        </div>

        <ActionLog
          feed={feed}
          viewing={browse.headed ?? view}
          table={table}
          onSelect={browse.goTo}
          className={cn("max-h-full", present && "hidden")}
        />
      </main>

      {/* outside the felt: its "earlier in the game" filter would shift fixed-position ghosts */}
      <FlightLayer step={browse.motion} root={felt} dim={!live} />
    </div>
  );
}
