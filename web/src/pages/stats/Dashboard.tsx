// MOCK (UI overhaul, Q8): a run's stats as a dashboard, at /stats/<id>/dashboard.
// Same data and the same chart components as Results.tsx; only the layout is
// new: key numbers in a strip, the main charts side by side in a grid of
// panels, and the details one click away in tabs instead of a long scroll.
// Once the layout is agreed, this replaces Results.tsx (phase 4).

import { Info } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Footer, Header } from "@/components/Header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { deleteRun, llnUrl, startRun, useRun } from "@/sims/api";
import { count, duration, editable, lineLabel, lineupText, ORDINALS, pct, seriesColor, when } from "@/sims/format";
import { isActive, type Rate } from "@/sims/types";
import { BaronBars } from "./charts/BaronBars";
import { BaronByCardTable, StartCardTable } from "./charts/CardTables";
import { CardChoices } from "./charts/CardChoices";
import { ConvergenceChart } from "./charts/ConvergenceChart";
import { Histogram } from "./charts/Histogram";
import { LossTable } from "./charts/LossTable";
import { RateBars } from "./charts/RateBars";
import { PerformanceSection } from "./Performance";
import { NumbersTable, Progress } from "./Results";
import "./charts/charts.css";
import "./Stats.css";

type Group = "players" | "bots" | "seats";

export default function Dashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { run, error } = useRun(id);
  const [group, setGroup] = useState<Group>("players");
  const [rate, setRate] = useState<"game" | "round">("game");
  const [problem, setProblem] = useState<string | null>(null);

  if (error || !run) {
    return (
      <Shell>
        <p className="text-muted-foreground">{error ?? "Loading…"}</p>
      </Shell>
    );
  }

  const stats = run.stats;
  const hasDuplicates = new Set(run.config.players.map((p) => p.bot)).size < run.config.players.length;
  const shown: Group = group === "bots" && !hasDuplicates ? "players" : group;
  const rows = (stats ? stats[shown] : []).map((line, i) => ({
    line,
    label: lineLabel(line, run),
    color: seriesColor(i),
  }));

  const act = (fn: () => Promise<unknown>) => () => {
    setProblem(null);
    fn().catch((e: Error) => setProblem(e.message));
  };
  const runAgain = act(async () =>
    navigate(`/stats/${(await startRun({ ...editable(run.config), seed: run.config.seed })).id}/dashboard`),
  );
  const remove = act(async () => {
    const msg = isActive(run)
      ? "Stop this simulation? Its results are thrown away."
      : `Delete “${run.config.name}” from the history?`;
    if (!window.confirm(msg)) return;
    await deleteRun(run.id);
    navigate("/stats");
  });

  // the leader by game win rate (ties: the first one)
  const leader = rows.reduce<(typeof rows)[number] | null>(
    (best, r) => ((r.line.gameWinRate?.p ?? -1) > (best?.line.gameWinRate?.p ?? -1) ? r : best),
    null,
  );

  return (
    <Shell>
      {/* ----- Title bar: what this run is, and what you can do with it ----- */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <p className="text-label text-muted-foreground">
            <Link to="/stats" className="text-muted-foreground no-underline hover:text-foreground">
              History
            </Link>{" "}
            / {when(run.createdAt)} ·{" "}
            <Link to={`/stats/${run.id}`} className="text-muted-foreground no-underline hover:text-foreground">
              classic view
            </Link>
          </p>
          <h1 className="truncate text-section font-semibold tracking-tight">{run.config.name}</h1>
          <p className="text-small text-muted-foreground">{lineupText(run)}</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge variant="outline">First to {run.config.targetRoundWins}</Badge>
            <Badge variant="outline">{run.config.rotateSeats ? "Seats rotate" : "Fixed seats"}</Badge>
            <Badge variant="outline" className="font-mono">
              Seed {run.config.seed}
            </Badge>
            {run.config.measureTime && <Badge variant="outline">Think time measured</Badge>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" onClick={runAgain}>
              Run again
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/new", { state: { run: run.config } })}>
              Edit & run
            </Button>
            {run.hasLln && (
              <Button size="sm" variant="outline" asChild>
                <a href={llnUrl(run.id)} download>
                  Download LLN
                </a>
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={remove}>
              {isActive(run) ? "Stop" : "Delete"}
            </Button>
          </div>
        </div>
      </header>

      {problem && (
        <p className="rounded-lg bg-error px-3 py-2 text-small text-error-foreground" role="alert">
          {problem}
        </p>
      )}
      <Progress run={run} />

      {stats && (
        <>
          {/* ----- Key numbers ----- */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Key numbers">
            <Tile
              label="Games"
              value={count(stats.games)}
              sub={isActive(run) ? `of ${count(run.config.games)}` : `${count(stats.rounds)} rounds`}
            />
            <Tile
              label="Leader"
              value={leader ? pct(leader.line.gameWinRate?.p) : "–"}
              sub={leader ? `${leader.label} · ${interval(leader.line.gameWinRate)}` : undefined}
              color={leader?.color}
            />
            <Tile
              label="Rounds per game"
              value={stats.roundsPerGame.mean?.toFixed(2) ?? "–"}
              sub={`shortest ${stats.roundsPerGame.min}, longest ${stats.roundsPerGame.max}`}
            />
            <Tile
              label="Tied rounds"
              value={count(stats.tiedRounds)}
              sub={`${pct(stats.tiedRounds / stats.rounds)} of rounds`}
            />
            <Tile
              label="Run time"
              value={duration(run.durationSec)}
              sub={run.durationSec ? `${count(Math.round(stats.games / run.durationSec))} games/s` : undefined}
            />
          </section>

          {/* ----- Grouping: applies to every panel ----- */}
          <div className="flex items-center gap-3">
            <span className="text-tiny font-semibold tracking-[0.08em] text-muted-foreground uppercase">Show</span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={shown}
              onValueChange={(v) => v && setGroup(v as Group)}
            >
              <ToggleGroupItem value="players">By player</ToggleGroupItem>
              {hasDuplicates && <ToggleGroupItem value="bots">By bot</ToggleGroupItem>}
              <ToggleGroupItem value="seats">By seat</ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* ----- The overview: the questions you open a run for ----- */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12" aria-label="Overview">
            <Panel
              className="xl:col-span-5"
              title={rate === "game" ? "Game win rate" : "Round win rate"}
              note={
                rate === "game"
                  ? "Games won. Lines show the 95% interval; the vertical line is a fair 1 in 4."
                  : "Rounds won. A tied showdown counts as a win for everyone in the tie."
              }
              action={
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={rate}
                  onValueChange={(v) => v && setRate(v as "game" | "round")}
                >
                  <ToggleGroupItem value="game">Games</ToggleGroupItem>
                  <ToggleGroupItem value="round">Rounds</ToggleGroupItem>
                </ToggleGroup>
              }
            >
              <RateBars
                reference={0.25}
                referenceLabel="25%"
                rows={rows.map((r) =>
                  rate === "game"
                    ? {
                        ...r,
                        rate: r.line.gameWinRate,
                        detail: `${count(r.line.gameWins)} of ${count(r.line.games)} games`,
                      }
                    : {
                        ...r,
                        rate: r.line.roundWinRate,
                        detail: `${count(r.line.roundWins)} of ${count(r.line.rounds)} rounds`,
                      },
                )}
              />
            </Panel>

            <Panel
              className="xl:col-span-7"
              title="Win rate over the run"
              note="Has it settled? Bands are the 95% interval so far."
            >
              {stats.convergence && stats.convergence.length > 1 ? (
                <ConvergenceChart
                  reference={0.25}
                  games={stats.convergence.map((pt) => pt.games)}
                  series={rows.map((r, i) => ({
                    label: r.label,
                    color: r.color,
                    points: stats.convergence!.map((pt) => pt[shown][i]),
                  }))}
                />
              ) : (
                <p className="text-small text-muted-foreground">Needs a few more games.</p>
              )}
            </Panel>

            <Panel
              className="xl:col-span-8"
              title="Cause of rejection"
              note="How each lost round was lost. Hover a cell for counts."
            >
              <LossTable rows={rows} />
            </Panel>

            <Panel
              className="xl:col-span-4"
              title="Rounds per game"
              note={`How long games lasted, first to ${run.config.targetRoundWins}.`}
            >
              <Histogram data={stats.roundsPerGame.histogram} unit="rounds" />
            </Panel>
          </section>

          {/* ----- Details, one click away ----- */}
          <Tabs defaultValue="play" className="gap-4">
            <TabsList>
              <TabsTrigger value="play">Play</TabsTrigger>
              <TabsTrigger value="context">Context</TabsTrigger>
              <TabsTrigger value="numbers">All numbers</TabsTrigger>
              <TabsTrigger value="performance">Performance</TabsTrigger>
            </TabsList>

            <TabsContent value="play" className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <Panel
                className="xl:col-span-6"
                title="Guard accuracy"
                note="Correct guesses out of guesses checked. Guards on a protected player don't count. The tick is the best a pure card counter could do on the same guesses (always naming the likeliest card by the face-up cards)."
              >
                <RateBars
                  markLabel="Best from card counting"
                  rows={rows.map((r) => ({
                    ...r,
                    rate: r.line.guard.accuracy,
                    mark: r.line.guard.countingBest,
                    detail: `${count(r.line.guard.correct)} of ${count(r.line.guard.correct + r.line.guard.incorrect)} guesses right · ${count(r.line.guard.protected)} on a protected player`,
                  }))}
                />
              </Panel>
              <Panel
                className="xl:col-span-6"
                title="Priest follow-up"
                note="Chances to use a Priest look on the next turn (a Guard, or a Baron that wins, against the seen player), and how often it was taken. Looks made unreliable since (the seen player played that kind of card, or was hit by a Prince or King) don't count."
              >
                <RateBars
                  rows={rows.map((r) => ({
                    ...r,
                    rate: r.line.priest.takenRate,
                    detail: `${count(r.line.priest.taken)} of ${count(r.line.priest.chances)} chances taken · ${count(r.line.priest.looks)} Priest looks`,
                  }))}
                />
              </Panel>
              <Panel
                className="xl:col-span-5"
                title="Baron comparisons"
                note="Outcomes of the Barons each player played. Right: Barons played."
              >
                <BaronBars rows={rows} />
              </Panel>
              <Panel
                className="xl:col-span-7"
                title="Baron by card kept"
                note="Comparisons won, by the card kept beside the Baron. Hover for won / tied / lost / protected."
              >
                <BaronByCardTable rows={rows} />
              </Panel>
              <Panel
                className="xl:col-span-12"
                title="Card choices"
                note="Which card gets played from each pair held. Switch to 'Won the round' and read down a column to find the best play with that card in hand."
              >
                <CardChoices rows={rows} />
              </Panel>
            </TabsContent>

            <TabsContent value="context" className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <Panel
                className="xl:col-span-4"
                title="Turn order"
                note="Round win rate by when you move in the round, whoever moves. The game's own first-mover advantage: why seats rotate."
              >
                <RateBars
                  reference={0.25}
                  referenceLabel="25%"
                  rows={stats.turnOrder.map((t) => ({
                    label: ORDINALS[t.position] ?? `${t.position + 1}th`,
                    color: "var(--primary)",
                    rate: t.roundWinRate,
                    detail: `${count(t.roundWins)} of ${count(t.rounds)} rounds`,
                  }))}
                />
              </Panel>
              <Panel
                className="xl:col-span-8"
                title="Start card"
                note="Round win rate by the card dealt: how much the deal decides. Shaded against the player's own overall rate (blue = helps, red = hurts)."
              >
                <StartCardTable rows={rows} />
              </Panel>
            </TabsContent>

            <TabsContent value="numbers">
              <Panel title="All numbers" note="Every number behind the charts, in one table.">
                <NumbersTable rows={rows} stats={stats} />
              </Panel>
            </TabsContent>

            <TabsContent value="performance">
              {/* still the classic layout inside; restyled with the rest in phase 4 */}
              <PerformanceSection run={run} stats={stats} rows={rows} group={shown} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </Shell>
  );
}

// "95% 28.0–30.4%"
function interval(r: Rate): string {
  return r ? `95% ${(r.lo * 100).toFixed(1)}–${pct(r.hi)}` : "";
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <Header />
      <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-6 pb-12">{children}</main>
      <Footer />
    </div>
  );
}

// A key number: caps label, the number, one line of context.
function Tile({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-3">
      <span className="text-tiny font-semibold tracking-[0.08em] text-muted-foreground uppercase">{label}</span>
      <span className="flex items-center gap-2 text-section leading-none font-semibold tracking-tight">
        {color && <span className="size-2.5 rounded-full" style={{ background: color }} />}
        {value}
      </span>
      {sub && <span className="truncate text-label text-muted-foreground">{sub}</span>}
    </div>
  );
}

// One chart or table: a title row (the note behind an info icon, to keep the
// panel compact; hover it to read), an optional control on the right, then
// the content.
function Panel({
  title,
  note,
  action,
  className = "",
  children,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 ${className}`}>
      <header className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-small font-semibold">
          {title}
          {note && (
            <span title={note} className="text-muted-foreground hover:text-foreground" aria-label={note}>
              <Info className="size-3.5" />
            </span>
          )}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}
