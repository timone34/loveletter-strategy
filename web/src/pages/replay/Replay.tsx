import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert, CircleCheck, FilePlus2, Play as PlayIcon } from "lucide-react";
import { Page } from "@/components/Page";
import { SectionTitle } from "@/components/SectionTitle";
import { Field, Segmented, Toggle } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GAME_CARDS } from "@/components/cardData";
import { useRuns } from "@/sims/api";
import { DEFAULT_CONFIG, loadConfig, saveConfig, type Speed, type TableConfig } from "../play/config";
import { checkLln, runGame, type CheckedGame, type LlnCheck, type Moment } from "./api";
import { FindMoments } from "./FindMoments";
import { LlnEditor } from "./LlnEditor";
import { focusLine } from "./lines";
import { TEMPLATE } from "./presets";

// /replay: type or paste a game in LLN (a whole file, one game, or a draft that
// stops anywhere) and watch it on the table, move for move. The server checks
// the text as you type (lln/tools.py) and the editor marks the line of the
// first problem. "Find in a run" loads a game from a simulation's saved LLN.
// /replay?run=<id> opens with that run picked in "Find in a run".

const TEXT_KEY = "loveletter.replayText"; // the text, kept between visits (it's your work)
const CHECK_DELAY = 300; // ms after the last keystroke

const SPEEDS: { value: Speed; label: string }[] = [
  { value: "slow", label: "Slow" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Fast" },
];

function savedText(): string {
  try {
    return localStorage.getItem(TEXT_KEY) ?? TEMPLATE;
  } catch {
    return TEMPLATE;
  }
}

export default function Replay() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const area = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState(savedText);
  // the server's check, with the text it checked: a newer text is "checking"
  const [result, setResult] = useState<{ text: string; check: LlnCheck } | null>(null);
  const empty = !text.trim();
  const check = !empty && result ? result.check : null;
  const checking = !empty && result?.text !== text;

  // the table settings: from the last replay, if there was one
  const [last] = useState(() => {
    const c = loadConfig();
    return c.mode === "replay" ? c : null;
  });
  const [gameNo, setGameNo] = useState<number | null>(last?.game ?? null);
  const [startRound, setStartRound] = useState(last?.startRound ?? 1);
  const [speed, setSpeed] = useState<Speed>(last?.speed ?? "normal");
  const [reveal, setReveal] = useState(last?.reveal ?? true);

  // ----- The text: kept, and checked a moment after each change ----- //
  useEffect(() => {
    try {
      localStorage.setItem(TEXT_KEY, text);
    } catch {
      // not kept; everything else still works
    }
    if (!text.trim()) return;
    const abort = new AbortController();
    const t = window.setTimeout(() => {
      checkLln(text, abort.signal)
        .then((c) => setResult({ text, check: c }))
        .catch((e: Error) => {
          if (abort.signal.aborted) return;
          const failed = { error: { line: null, message: e.message }, complete: false, incomplete: null, games: [] };
          setResult({ text, check: failed });
        });
    }, CHECK_DELAY);
    return () => {
      abort.abort();
      window.clearTimeout(t);
    };
  }, [text]);

  const games = check && !check.error ? check.games : [];
  const game: CheckedGame | undefined = games.find((g) => g.number === gameNo) ?? games[0];
  const rounds = game?.rounds ?? [];
  const round = Math.min(startRound, Math.max(1, rounds.length));
  const errorLine = check?.error?.line ?? null;
  const ready = !checking && !!game?.checked && !check?.error;

  // ----- Find in a run ----- //
  const { runs } = useRuns();
  const withGames = useMemo(() => (runs ?? []).filter((r) => r.hasLln && r.status === "done"), [runs]);
  const [run, setRun] = useState<string | null>(params.get("run"));
  const chosenRun = run ?? withGames[0]?.id ?? null;
  const [opened, setOpened] = useState<Moment | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const open = (m: Moment) => {
    if (!chosenRun) return;
    setLoadError(null);
    runGame(chosenRun, m.game)
      .then((t) => {
        setText(t);
        setGameNo(m.game);
        setStartRound(m.round);
        setOpened(m);
      })
      .catch((e: Error) => setLoadError(e.message));
  };

  const start = () => {
    if (!game) return;
    const config: TableConfig = {
      ...DEFAULT_CONFIG,
      mode: "replay",
      name: opened ? `Game ${opened.game}, round ${opened.round}` : "Replay",
      players: game.players.map((p) => ({ name: p.name, bot: p.strategy })),
      lln: text,
      game: game.number,
      startRound: round,
      speed,
      reveal,
    };
    saveConfig(config);
    navigate("/play/table", { state: { start: true } });
  };

  return (
    <Page>
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-[minmax(0,1fr)_400px] content-start gap-x-10 gap-y-6 px-[clamp(20px,4vw,64px)] pt-6 pb-8">
        {/* ----- The editor ----- */}
        <section className="flex min-w-0 flex-col gap-3" aria-label="Editor">
          <header className="mb-1">
            <h1 className="text-page leading-[1.1] font-bold tracking-[-0.04em]">Replay a game</h1>
            <p className="mt-1.5 text-small text-muted-foreground">
              Paste or type a game in Love Letter Notation and watch it on the table, move for move. It may stop after
              any move: type up only the scene you want to show.
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setText(TEMPLATE)}>
              <FilePlus2 aria-hidden="true" /> Start from the template
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setText("")} disabled={!text}>
              Clear
            </Button>
            <Status
              check={check}
              checking={checking}
              empty={empty}
              onGoTo={(line) => focusLine(area.current, text, line)}
            />
          </div>

          <LlnEditor
            value={text}
            onChange={(t) => {
              setText(t);
              setOpened(null);
            }}
            errorLine={errorLine}
            areaRef={area}
            placeholder="[Version: 1.5] ..."
            className="h-[calc(100svh-290px)] min-h-[420px]"
          />
        </section>

        {/* ----- On the table, the deals, find in a run ----- */}
        <aside className="flex flex-col gap-8 pt-2" aria-label="Replay settings">
          <section>
            <SectionTitle n={1} title="On the table" />
            <div className="flex flex-col gap-5 rounded-xl border bg-card p-5">
              {games.length > 1 && (
                <Field label="Game">
                  <Select value={String(game?.number)} onValueChange={(v) => setGameNo(Number(v))}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {games.map((g) => (
                        <SelectItem key={g.number} value={String(g.number)}>
                          Game {g.number}
                          {g.rounds ? ` · ${g.rounds.length} rounds` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              {rounds.length > 1 && (
                <Field label="Start from" hint="The rounds before it are on the table at once, and in the log.">
                  <Select value={String(round)} onValueChange={(v) => setStartRound(Number(v))}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {rounds.map((r) => (
                        <SelectItem key={r.number} value={String(r.number)}>
                          Round {r.number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <Field label="Speed">
                <Segmented label="Speed" value={speed} options={SPEEDS} onChange={setSpeed} />
              </Field>
              <Toggle checked={reveal} onChange={setReveal}>
                Every hand face up
              </Toggle>
              <Button type="button" size="lg" className="w-full" onClick={start} disabled={!ready}>
                <PlayIcon aria-hidden="true" /> Play on the table
              </Button>
            </div>
          </section>

          {game?.rounds && (
            <section>
              <SectionTitle n={2} title="The deals" note="Burned card and first hands, from your [Deck] tags." />
              <Deals game={game} />
            </section>
          )}

          <section>
            <SectionTitle n={game?.rounds ? 3 : 2} title="Find in a run" />
            <FindMoments runs={withGames} run={chosenRun} onRun={setRun} onOpen={open} opened={opened} />
            {loadError && <p className="mt-2 text-small text-destructive">{loadError}</p>}
          </section>
        </aside>
      </div>
    </Page>
  );
}

// Under-the-toolbar line: checking, the first problem (with a jump to its line), or all clear.
function Status({
  check,
  checking,
  empty,
  onGoTo,
}: {
  check: LlnCheck | null;
  checking: boolean;
  empty: boolean;
  onGoTo: (line: number) => void;
}) {
  let content;
  if (empty) content = <span className="text-muted-foreground">Nothing to replay yet.</span>;
  else if (checking || !check) content = <span className="text-muted-foreground">Checking…</span>;
  else if (check.error) {
    const { line, message } = check.error;
    content = (
      <span className="flex min-w-0 items-center gap-2 text-destructive">
        <CircleAlert className="size-4 flex-none" aria-hidden="true" />
        <span className="truncate">
          {line !== null && (
            <button
              type="button"
              className="font-semibold underline-offset-2 hover:underline"
              onClick={() => onGoTo(line)}
            >
              Line {line}:
            </button>
          )}{" "}
          {message}
        </span>
      </span>
    );
  } else {
    const n = check.games.length;
    const first = check.games[0];
    const what = check.complete
      ? `A complete LLN file: ${n} ${n === 1 ? "game" : "games"}.`
      : n === 1 && first.rounds && !first.finished
        ? `A draft: it stops in round ${first.rounds.length}, after ${first.rounds[first.rounds.length - 1].turns} ${
            first.rounds[first.rounds.length - 1].turns === 1 ? "turn" : "turns"
          }.`
        : "A draft: every move checks out.";
    content = (
      <span className="flex min-w-0 items-center gap-2">
        <CircleCheck className="size-4 flex-none text-link" aria-hidden="true" />
        <span className="truncate">{what}</span>
      </span>
    );
  }
  return (
    <p className="ml-auto flex min-w-0 text-small" aria-live="polite">
      {content}
    </p>
  );
}

const CARD_BY_LETTER = Object.fromEntries(GAME_CARDS.map((c) => [c.letter, c]));

// Per round: who deals, the burned card and everyone's first card.
function Deals({ game }: { game: CheckedGame }) {
  return (
    <ol className="flex max-h-80 flex-col gap-3 overflow-auto">
      {game.rounds!.map((r) => (
        <li key={r.number} className="rounded-lg border bg-card px-4 py-3">
          <p className="mb-2 flex items-baseline justify-between gap-3 text-small">
            <span className="font-semibold">Round {r.number}</span>
            <span className="text-label text-muted-foreground">
              {game.players[r.dealer].name} deals · burned <CardChip letter={r.burn} />
            </span>
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-label">
            {game.players.map((p, seat) => (
              <li key={seat} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {seat + 1}. {p.name}
                </span>
                <CardChip letter={r.hands[seat]} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

// A card by its LLN letter: the letter on its ribbon colour, and its name.
function CardChip({ letter }: { letter: string | null }) {
  const card = letter ? CARD_BY_LETTER[letter] : undefined;
  if (!card) return <span className="text-muted-foreground">?</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-foreground">
      <span
        className="grid size-4 place-items-center rounded-sm font-mono text-tiny font-bold ring-1 ring-black/15"
        // dark letters on the light ribbons, white on Priest red, King teal and Countess blue
        style={{ background: `var(--card-${card.value})`, color: [2, 6, 7].includes(card.value) ? "#fff" : "#1d1f17" }}
      >
        {card.letter}
      </span>
      {card.name}
    </span>
  );
}
