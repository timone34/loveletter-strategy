import { useId, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Page } from "../../components/Page";
import { Loading, Notice } from "../../components/Notice";
import { StatusBadge } from "../../components/StatusBadge";
import { Field, Segmented, Stepper, Toggle } from "../../components/Field";
import { Heart } from "../../components/Heart";
import { SectionTitle } from "../../components/SectionTitle";
import { BotTile, LibraryTile, YouTile, type SeatedBot } from "../../components/BotTiles";
import { botFamilies, useBots, type BotInfo } from "../play/useBots";
import { randomSeed, saveConfig, type Speed, type Visibility } from "../play/config";
import { startRun, useLineupSpeeds, useRuns } from "../../sims/api";
import { count, defaultName, duration, estimate, lineupText, when } from "../../sims/format";
import { isActive, type LineupSpeed, type RunConfig } from "../../sims/types";
import {
  DEFAULT_SETUP,
  MAX_GAMES,
  fromRun,
  loadSetup,
  saveSetup,
  toRunConfig,
  toTableConfig,
  validate,
  type Mode,
  type SetupConfig,
} from "./config";

// The setup page (/new): pick the lineup and settings, then Play, Watch or
// Simulate. Everything starts here.
//
// Layout: the mode switch and seats across the top, the bot library below
// them, and the settings for the chosen mode in a column on the right.
// Clicking a seat makes it "active"; clicking a bot in the library seats it there.
//
// Every visit starts from the defaults (DEFAULT_SETUP), except:
// - from the table's "Table settings" button (router state { keep: true }):
//   the settings of the last game, to change and start again;
// - with a run in the router state ("Edit & run" on a Stats page): that run.
// Arriving with ?mode=simulate (old /simulate links) picks that mode.

const GAME_PRESETS = [100, 1000, 10_000, 100_000];

const MODES: { value: Mode; label: string; title: string; intro: string; go: string }[] = [
  {
    value: "play",
    label: "Play",
    title: "Set the table",
    intro: "Pick three bots to play against and choose the house rules.",
    go: "Sit down",
  },
  {
    value: "watch",
    label: "Watch",
    title: "Watch the bots play",
    intro: "Seat four bots and watch one game, move by move.",
    go: "Watch",
  },
  {
    value: "simulate",
    label: "Simulate",
    title: "Pit the bots against each other",
    intro: "Seat four bots, choose how many games, and watch the numbers come in.",
    go: "Run",
  },
];

export default function Setup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { bots, error: botsError, retry } = useBots();
  const { runs } = useRuns();
  const speeds = useLineupSpeeds();

  const [draft, setDraft] = useState<SetupConfig>(() => {
    const saved = location.state?.keep ? loadSetup() : DEFAULT_SETUP;
    const run = location.state?.run as RunConfig | undefined;
    if (run) return fromRun(run, loadSetup());
    const mode = new URLSearchParams(location.search).get("mode");
    return MODES.some((m) => m.value === mode) ? { ...saved, mode: mode as Mode } : saved;
  });
  const [activeSlot, setActive] = useState(0); // the bot seat the library fills
  const [problem, setProblem] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const ids = { name: useId(), games: useId(), seed: useId() };

  const config = withKnownBots(draft, bots);
  const botById = new Map((bots ?? []).map((b) => [b.id, b]));
  const families = botFamilies(bots ?? []).filter((f) => f.versions.some((v) => v.listed));
  // the version each family card shows when the active seat isn't one of its bots
  const [shownVersion, setShownVersion] = useState<Record<string, string>>({});
  const mode = MODES.find((m) => m.value === config.mode)!;
  const play = config.mode === "play";
  const simulate = config.mode === "simulate";
  const slots = play ? 3 : 4; // bot seats in use; in Play the fourth bot sits out
  const active = Math.min(activeSlot, slots - 1);

  const update = (changes: Partial<SetupConfig>) => {
    setDraft({ ...config, ...changes });
    setProblem(null);
  };
  const setPlayer = (i: number, changes: Partial<SeatedBot>) =>
    update({ players: config.players.map((p, j) => (j === i ? { ...p, ...changes } : p)) });

  const pickBot = (id: string) => {
    setPlayer(active, { bot: id });
    setActive((active + 1) % slots); // on to the next seat, so a few clicks fill the table
  };
  const randomLineup = () => {
    const listed = (bots ?? []).filter((b) => b.listed);
    if (!listed.length) return;
    update({
      players: config.players.map((p) => ({ ...p, bot: listed[Math.floor(Math.random() * listed.length)].id })),
    });
  };
  // the ladder setup: the bot in seat 1 against three of a fixed opponent
  const versusField = (opponent: string) =>
    update({ players: config.players.map((p, i) => (i === 0 ? p : { ...p, bot: opponent })) });
  const mirror = () => update({ players: config.players.map((p) => ({ ...p, bot: config.players[0].bot })) });

  const start = async (e: FormEvent) => {
    e.preventDefault();
    const issue = bots ? validate(config) : "The bot list hasn't loaded yet.";
    if (issue) return setProblem(issue);
    saveSetup(config);
    if (!simulate) {
      saveConfig(toTableConfig(config));
      navigate("/play/table", { state: { start: true } });
      return;
    }
    setStarting(true);
    try {
      const record = await startRun(toRunConfig(config));
      navigate(`/stats/${record.id}`);
    } catch (err) {
      setProblem((err as Error).message);
      setStarting(false);
    }
  };

  // Seats in order. In Play your tile goes in your seat (drawn last when random)
  // and the three bots fill the rest, in order.
  const youAt = config.youSeat ?? 3;
  const seats: ({ kind: "you" } | { kind: "bot"; slot: number })[] = Array.from({ length: slots }, (_, slot) => ({
    kind: "bot",
    slot,
  }));
  if (play) seats.splice(youAt, 0, { kind: "you" });

  const busy = runs?.filter(isActive).length ?? 0;
  const sections = { seats: 1, bots: 2, recent: 3, settings: simulate ? 4 : 3 };

  return (
    <Page>
      {/* Sized for a desktop browser (fullscreen 1920x1080 fits without scrolling); smaller windows scroll.
          Two columns: head, seats and bots on the left; the settings and the start card on the right. */}
      <form
        className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-[minmax(0,1fr)_400px] grid-rows-[auto_auto_1fr] content-start gap-x-10 gap-y-8 px-[clamp(20px,4vw,64px)] pt-6 pb-4"
        onSubmit={start}
      >
        <header className="col-start-1">
          {/* the mode switches what the page is for: Tabs, without panels (the page is the panel) */}
          <Tabs value={config.mode} onValueChange={(m) => update({ mode: m as Mode })} className="mb-4">
            <TabsList aria-label="Mode">
              {MODES.map((m) => (
                <TabsTrigger key={m.value} value={m.value} className="px-4">
                  {m.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <h1 className="text-page leading-[1.1] font-bold tracking-[-0.04em]">{mode.title}</h1>
          <p className="mt-1.5 text-small text-muted-foreground">{mode.intro}</p>
        </header>

        {/* ----- Seats ----- */}
        <section className="col-start-1" aria-label="Seats">
          <SectionTitle
            n={sections.seats}
            title="Seats"
            note={
              play
                ? `You take the place of ${config.players[3].name || "seat 4's bot"}.`
                : simulate
                  ? config.rotateSeats
                    ? "Everyone moves one seat after each game."
                    : "Seats stay fixed for every game."
                  : "Seat 1 deals the first round; seat 2 starts."
            }
            action={
              <span className="flex gap-1.5">
                {!play && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => versusField("RandomChoice")}
                      disabled={!bots}
                    >
                      Seat 1 vs 3× Random
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={mirror} disabled={!bots}>
                      Mirror seat 1
                    </Button>
                  </>
                )}
                <Button type="button" variant="outline" size="sm" onClick={randomLineup} disabled={!bots?.length}>
                  Random lineup
                </Button>
              </span>
            }
          />
          <div className="grid grid-cols-4 gap-4">
            {seats.map((s, i) =>
              s.kind === "you" ? (
                <YouTile
                  key="you"
                  seat={i}
                  random={config.youSeat === null}
                  name={config.you}
                  onName={(you) => update({ you })}
                  onMove={(d) => update({ youSeat: youAt + d })}
                />
              ) : (
                <BotTile
                  key={s.slot}
                  seat={i}
                  opponent={config.players[s.slot]}
                  bot={botById.get(config.players[s.slot].bot)}
                  active={active === s.slot}
                  onActivate={() => setActive(s.slot)}
                  onName={(name) => setPlayer(s.slot, { name })}
                />
              ),
            )}
          </div>
        </section>

        {/* ----- Bot library (+ recent runs when simulating) ----- */}
        <section className="col-start-1 min-h-0" aria-label="Bots">
          <SectionTitle
            n={sections.bots}
            title="Bots"
            note={
              <>
                Choosing for <strong>{config.players[active].name || `seat ${active + 1}`}</strong>. Click a bot to seat
                it.
              </>
            }
          />
          {botsError ? (
            <Notice
              tone="error"
              action={
                <Button type="button" variant="outline" size="sm" onClick={retry}>
                  Try again
                </Button>
              }
            >
              {botsError} Start it from the project root with <code>uvicorn server:app --port 8000</code>.
            </Notice>
          ) : !bots ? (
            <Loading label="Loading bots" rows={2} height="h-24" />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
              {families.map((f) => {
                const ids = f.versions.map((v) => v.id);
                const activeBot = config.players[active].bot;
                const holdsActive = ids.includes(activeBot); // the seat you're choosing for has one of these
                const listed = f.versions.filter((v) => v.listed);
                // shown: the active seat's version, else the one picked in the dropdown, else the latest
                const shown =
                  botById.get(holdsActive ? activeBot : (shownVersion[f.family] ?? "")) ?? listed[listed.length - 1];
                return (
                  <LibraryTile
                    key={f.family}
                    family={f}
                    shown={shown}
                    versions={listed.includes(shown) ? listed : [...listed, shown]}
                    selected={holdsActive}
                    seatedAt={seats.flatMap((s, i) =>
                      s.kind === "bot" && ids.includes(config.players[s.slot].bot) ? [i + 1] : [],
                    )}
                    onPick={() => pickBot(shown.id)}
                    onVersion={(id) => {
                      setShownVersion({ ...shownVersion, [f.family]: id });
                      if (holdsActive) setPlayer(active, { bot: id }); // switching the version of a seated bot
                    }}
                  />
                );
              })}
            </div>
          )}

          {simulate && (
            <div className="mt-8">
              <SectionTitle
                n={sections.recent}
                title="Recent runs"
                action={
                  <Button asChild variant="link" size="xs" className="h-auto p-0">
                    <Link to="/stats">
                      All runs <ArrowRight />
                    </Link>
                  </Button>
                }
              />
              {!runs?.length ? (
                <Notice>No simulations yet. Your runs will be listed here and under History.</Notice>
              ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
                  {runs.slice(0, 4).map((r) => (
                    <li key={r.id}>
                      <Link
                        to={`/stats/${r.id}`}
                        className="flex h-full flex-col gap-0.5 rounded-xl border bg-card/60 px-4 py-3 text-label transition-colors duration-(--motion-fast) hover:border-[var(--accent)] hover:bg-card"
                      >
                        <strong className="truncate text-small">{r.config.name}</strong>
                        <span className="text-muted-foreground">{lineupText(r)}</span>
                        <span className="text-muted-foreground">
                          {count(r.config.games)} games · {when(r.createdAt)}
                        </span>
                        <StatusBadge status={r.status} className="mt-1 self-start" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* ----- Settings for this mode ----- */}
        <aside className="col-start-2 row-span-full flex flex-col gap-4" aria-label="Settings">
          <div className="flex flex-col gap-5 rounded-xl border bg-card px-6 pt-5 pb-6">
            <SectionTitle n={sections.settings} title={simulate ? "Run" : "Table"} className="mb-0" />

            {simulate ? (
              <Field
                label="Run name"
                htmlFor={ids.name}
                aside={
                  config.runName && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      className="h-auto p-0"
                      onClick={() => update({ runName: "" })}
                    >
                      Use lineup
                    </Button>
                  )
                }
              >
                <Input
                  id={ids.name}
                  className="h-10 text-small"
                  value={config.runName}
                  maxLength={60}
                  placeholder={defaultName(config.players.map((p) => p.bot))}
                  onChange={(e) => update({ runName: e.target.value })}
                />
              </Field>
            ) : (
              <Field label="Table name" htmlFor={ids.name}>
                <Input
                  id={ids.name}
                  className="h-10 text-small"
                  value={config.tableName}
                  maxLength={40}
                  placeholder={DEFAULT_SETUP.tableName}
                  onChange={(e) => update({ tableName: e.target.value })}
                />
              </Field>
            )}

            {simulate && (
              <Field
                label="Games"
                htmlFor={ids.games}
                hint={
                  <>
                    {estimateText(config, speeds)} A win rate from this many games is accurate to roughly ±
                    {pctHalfWidth(config.games)}.
                  </>
                }
              >
                <Segmented<number>
                  label="Games"
                  value={GAME_PRESETS.includes(config.games) ? config.games : -1}
                  onChange={(games) => update({ games })}
                  options={GAME_PRESETS.map((n) => ({ value: n, label: n >= 1000 ? `${n / 1000}k` : String(n) }))}
                />
                <Input
                  id={ids.games}
                  className="h-10 font-mono text-small"
                  type="number"
                  min={1}
                  max={MAX_GAMES}
                  value={config.games}
                  onChange={(e) =>
                    update({ games: Math.max(1, Math.min(MAX_GAMES, Math.round(Number(e.target.value) || 1))) })
                  }
                />
              </Field>
            )}

            <Field label="Round wins to win">
              <Stepper
                label="Round wins to win"
                value={config.targetRoundWins}
                min={1}
                max={9}
                onChange={(targetRoundWins) => update({ targetRoundWins })}
              >
                <span className="flex gap-0.5 text-body text-[var(--accent)]" aria-hidden="true">
                  {Array.from({ length: config.targetRoundWins }, (_, i) => (
                    <Heart key={i} />
                  ))}
                </span>
              </Stepper>
            </Field>

            {!simulate && (
              <Field label="Speed" hint="How long the bots take between moves.">
                <Segmented<Speed>
                  label="Speed"
                  value={config.speed}
                  onChange={(speed) => update({ speed })}
                  options={[
                    { value: "slow", label: "Slow" },
                    { value: "normal", label: "Normal" },
                    { value: "fast", label: "Fast" },
                  ]}
                />
              </Field>
            )}

            {simulate && (
              <Field label="Seats" hint="Rotating cancels out any advantage of sitting in a particular seat.">
                <Toggle checked={config.rotateSeats} onChange={(rotateSeats) => update({ rotateSeats })}>
                  Rotate seats every game
                </Toggle>
              </Field>
            )}

            <Field
              label={simulate ? "Seed" : "Deck seed"}
              htmlFor={ids.seed}
              hint={
                simulate
                  ? "Same seed = same decks for any lineup, and the same games for the same lineup. Empty rolls one; it's kept with the run."
                  : "The same seed deals the same cards, round for round. Leave empty for fresh shuffles."
              }
              aside={
                config.seed ? (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="h-auto p-0"
                    onClick={() => update({ seed: "" })}
                  >
                    Clear
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="h-auto p-0"
                    onClick={() => update({ seed: randomSeed() })}
                  >
                    Roll one
                  </Button>
                )
              }
            >
              <Input
                id={ids.seed}
                className="h-10 font-mono text-small"
                value={config.seed}
                maxLength={40}
                placeholder="random"
                onChange={(e) => update({ seed: e.target.value })}
              />
            </Field>

            {play && (
              <>
                <Field label="Your seat">
                  <Toggle
                    checked={config.youSeat === null}
                    onChange={(random) => update({ youSeat: random ? null : 3 })}
                  >
                    Random seat each game
                  </Toggle>
                </Field>
                <Field label="Visibility" hint="Multiplayer isn't built yet. This is kept for when it is.">
                  <Segmented<Visibility>
                    label="Visibility"
                    value={config.visibility}
                    onChange={(visibility) => update({ visibility })}
                    options={[
                      { value: "private", label: "Private" },
                      { value: "public", label: "Public" },
                    ]}
                  />
                </Field>
              </>
            )}

            {config.mode === "watch" && (
              <Field
                label="Hands"
                hint="Off: see only what a spectator at the table could. Can be switched during the game."
              >
                <Toggle checked={config.reveal} onChange={(reveal) => update({ reveal })}>
                  Show every hand
                </Toggle>
              </Field>
            )}

            {simulate && (
              <Field
                label="Game record"
                hint={
                  <>
                    Save every game as LLN to download or replay later (about{" "}
                    {Math.max(1, Math.round((config.games * 65) / 1000))} KB compressed).
                  </>
                }
              >
                <Toggle checked={config.saveLln} onChange={(saveLln) => update({ saveLln })}>
                  Keep the games
                </Toggle>
              </Field>
            )}

            {simulate && (
              <Field
                label="Performance"
                hint="Time every bot decision, for the Performance section of the stats. Makes the run about 20% slower."
              >
                <Toggle checked={config.measureTime} onChange={(measureTime) => update({ measureTime })}>
                  Measure think time
                </Toggle>
              </Field>
            )}
          </div>

          {/* the start card: what will happen, and the button that does it */}
          <div className="flex flex-col gap-3.5 rounded-xl bg-primary px-6 py-5 text-primary-foreground shadow-[0_18px_36px_-24px_rgb(var(--shadow)/70%)]">
            <p className="text-label leading-normal [&_span]:opacity-70">{summary(config, botById)}</p>
            {simulate && busy > 0 && (
              <p className="text-label opacity-70">
                <span>
                  {busy} run{busy > 1 ? "s" : ""} ahead in the queue.
                </span>
              </p>
            )}
            {problem && (
              <p className="rounded-lg bg-primary-foreground/15 px-3 py-2 text-label font-semibold" role="alert">
                {problem}
              </p>
            )}
            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="border-primary-foreground/35 bg-transparent text-primary-foreground hover:border-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground dark:bg-transparent"
                onClick={() => {
                  setDraft({ ...DEFAULT_SETUP, mode: config.mode });
                  setActive(0);
                  setProblem(null);
                }}
              >
                <RotateCcw /> Reset
              </Button>
              <Button
                type="submit"
                size="lg"
                className="flex-1 bg-primary-foreground font-bold text-link transition-[translate,box-shadow] duration-(--motion-fast) hover:-translate-y-px hover:bg-primary-foreground hover:shadow-[0_8px_18px_-10px_rgb(0_0_0/50%)]"
                disabled={!bots || starting}
              >
                {starting ? (
                  "Starting…"
                ) : (
                  <>
                    {mode.go} <ArrowRight />
                  </>
                )}
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </Page>
  );
}

// ±half-width of a 95% interval for a 25% win rate over n games, as text
// "About 2.4 s, going by your last run of this lineup (25 Nov)." or the rough default
function estimateText(c: SetupConfig, speeds: Record<string, LineupSpeed> | null): string {
  const { sec, from } = estimate(
    speeds,
    c.players.map((p) => p.bot),
    c.targetRoundWins,
    c.games,
    c.measureTime,
    c.saveLln,
  );
  const basis = from
    ? `going by the last run of this lineup (${new Date(from).toLocaleDateString(undefined, { day: "numeric", month: "short" })})`
    : "a rough guess until this lineup has been run";
  return `About ${duration(sec)}, ${basis}.`;
}

function pctHalfWidth(n: number): string {
  const half = 1.96 * Math.sqrt((0.25 * 0.75) / n) * 100;
  return `${half < 1 ? half.toFixed(1) : Math.round(half)} points`;
}

// "You vs Card Counter Bot, 2× Random Bot · first to 3" and friends
function summary(c: SetupConfig, botById: Map<string, BotInfo>) {
  const name = (id: string) => botById.get(id)?.name ?? id;
  const group = (players: SeatedBot[]) => {
    const counts = new Map<string, number>();
    for (const p of players) counts.set(p.bot, (counts.get(p.bot) ?? 0) + 1);
    return [...counts].map(([id, n]) => `${n > 1 ? `${n}× ` : ""}${name(id)}`);
  };
  const rest = <span> · first to {c.targetRoundWins}</span>;
  if (c.mode === "play")
    return (
      <>
        <strong>{c.you || "You"}</strong> vs {group(c.players.slice(0, 3)).join(", ")}
        {rest}
      </>
    );
  if (c.mode === "watch")
    return (
      <>
        <strong>One game</strong> · {group(c.players).join(" vs ")}
        {rest}
      </>
    );
  return (
    <>
      <strong>{count(c.games)} games</strong> · {group(c.players).join(" vs ")}
      {rest}
    </>
  );
}

// A saved lineup can name a bot that no longer exists: swap it for the first bot.
function withKnownBots(config: SetupConfig, bots: BotInfo[] | null): SetupConfig {
  if (!bots?.length || config.players.every((p) => bots.some((b) => b.id === p.bot))) return config;
  return {
    ...config,
    players: config.players.map((p) => (bots.some((b) => b.id === p.bot) ? p : { ...p, bot: bots[0].id })),
  };
}
