import { Notice } from "../../components/Notice";
import { SectionTitle } from "../../components/SectionTitle";
import { useLineupSpeeds } from "../../sims/api";
import { count, duration, pct, secs } from "../../sims/format";
import type { Line, RunRecord, Stats, Timing } from "../../sims/types";
import { DecisionTable, ThinkByCardTable } from "./charts/ThinkTables";
import { PerfTable } from "./charts/PerfTable";
import { PhaseBar } from "./charts/PhaseBar";
import { TimeHistogram } from "./charts/TimeHistogram";
import { TimeLines, type TimePoint } from "./charts/TimeLines";
import { Card, Kpi } from "./parts";
import { timePhases } from "./phases";

// The fourth section of a run's Stats page: how fast the bots think and where
// the run's time went. What every number means is in stats/tally.py's
// docstring ("Performance"); how it's measured in stats/timing.py.
//
// Think time needs the run's "Measure think time" setting; the phase split
// (playing / counting / writing LLN) is there for every run since format 4.
//
// The parts of the 'Where the time went' bar are worked out in phases.ts.
// Rows follow the page's "By player / By bot / By seat" switch.

type Row = { label: string; color: string; line: Line };
type Group = "players" | "bots" | "seats";

const MIN_TURNS = 30; // a cycle or round with fewer turns than this is left off the line charts

export function PerformanceSection({
  run,
  stats,
  rows,
  group,
}: {
  run: RunRecord;
  stats: Stats;
  rows: Row[];
  group: Group;
}) {
  const speeds = useLineupSpeeds();
  const t = timePhases(run, stats, speeds);
  if (!t) return null; // a run from before performance was measured
  const { phases, mPlay, wall, timing, perf } = t;
  const m = timing.machine;

  return (
    <section className="stats-section" aria-label="Performance">
      <SectionTitle n={4} title="Performance" note="How fast do the bots think, and where does the time go?" />
      <p className="stats__filter-note">
        Wall time on {m.cpu || "an unknown CPU"}
        {m.cores ? ` (${m.cores} cores)` : ""}, {m.system}, Python {m.python}. Times vary a little from run to run, even
        with the same seed: compare bots within a run, or runs on the same machine.
      </p>

      <section className="kpis" aria-label="Speed">
        <Kpi
          label="Simulation time"
          value={duration(wall)}
          sub={`${run.durationSec == null ? "so far · " : ""}play ${secs(timing.playSec)} · stats ${secs(timing.countSec)} · LLN ${secs(timing.llnSec)}`}
        />
        <Kpi
          label="Games per second"
          value={wall > 0 ? count(Math.round(stats.games / wall)) : "–"}
          sub={`${secs(wall / stats.games)} a game, whole run`}
        />
        {perf && (
          <>
            <Kpi
              label="Game time"
              value={secs(perf.gameTime.median)}
              sub={`median · mean ${secs(perf.gameTime.mean)} · p95 ${secs(perf.gameTime.p95)}`}
            />
            <Kpi
              label="Round time"
              value={secs(perf.perRound)}
              sub={`mean · ${stats.roundsPerGame.mean?.toFixed(2) ?? "–"} rounds a game`}
            />
            <Kpi label="Bots' share" value={pct(perf.think / perf.total)} sub="of game time; the rest is the engine" />
          </>
        )}
      </section>

      <Card
        title="Where the time went"
        note="The whole run, from the first game to the last. Striped parts: what measuring think time cost, taken out of the part next to it. Hover a part for seconds."
      >
        <PhaseBar phases={phases} />
        {perf && !mPlay && (
          <p className="stats__filter-note">
            What the stopwatch costs during play is still inside Engine: run this lineup once with “Measure think time”
            off to measure it.
          </p>
        )}
        {mPlay && mPlay.sec <= 0 && (
          <p className="stats__filter-note">
            This run played no slower per turn than the latest untimed run of this lineup ({mPlay.date}): the
            stopwatch's cost is lost in the noise between runs.
          </p>
        )}
      </Card>

      {!perf ? (
        <Notice>
          Think time wasn't measured for this run. Turn on “Measure think time” in the setup to see it (Edit & run).
        </Notice>
      ) : (
        <>
          <div className="stats__columns">
            <div className="stats__column">
              <Card
                title="Think time by cycle"
                note={`Mean per turn by the turn's cycle (1 = everyone's first turn of the round). Bands are the 95% interval; cycles with fewer than ${MIN_TURNS} turns are left out.`}
              >
                <ByStep rows={rows} steps={(t) => t.byCycle.map((c) => [c.cycle, c])} name="Cycle" />
              </Card>

              <Card
                title="Think time by round"
                note="Mean per turn by round number in the game. Does a bot that remembers things between rounds get slower?"
              >
                <ByStep rows={rows} steps={(t) => t.byRound.map((r) => [r.round, r])} name="Round" />
              </Card>
            </div>
            <div className="stats__column">
              <Card
                title="Game time"
                note="How long each game took, engine and bots together. Columns get about 26% wider to the right, so the slow tail fits."
              >
                {perf.gameHistogram && (
                  <TimeHistogram bins={perf.gameHistogram} median={perf.gameTime.median} p95={perf.gameTime.p95} />
                )}
              </Card>

              <Card
                title="Over the run"
                note="Think time per turn in each stretch of the run (not cumulative). A line that climbs: a bot that slows down as it plays more games."
              >
                {perf.overTime && perf.overTime.length > 1 ? (
                  <TimeLines
                    xs={perf.overTime.map((p) => p.games)}
                    series={rows.map((r, i) => ({
                      label: r.label,
                      color: r.color,
                      points: perf.overTime!.map((p) => point(p[group][i])),
                    }))}
                    xLabel={(g) => count(g)}
                    tipTitle={(g) => `Games up to ${count(g)}`}
                    ariaLabel="Think time per turn over the run"
                  />
                ) : (
                  <Notice>Needs a few more games.</Notice>
                )}
              </Card>
            </div>
          </div>

          <div className="stats__columns">
            <div className="stats__column">
              <Card
                title="By decision"
                note="Mean time per call: which card to play (every turn), which target (cards that have one), which card to name for a Guard. More highlighted = slower."
              >
                <DecisionTable rows={rows} />
              </Card>
            </div>
            <div className="stats__column">
              <Card title="Game time over the run" note="Mean time per game in each stretch of the run.">
                {perf.overTime && perf.overTime.length > 1 ? (
                  <TimeLines
                    xs={perf.overTime.map((p) => p.games)}
                    series={[
                      {
                        label: "Game time",
                        color: "var(--primary)",
                        points: perf.overTime.map((p) => point(p.gameTime)),
                      },
                    ]}
                    xLabel={(g) => count(g)}
                    tipTitle={(g) => `Games up to ${count(g)}`}
                    ariaLabel="Time per game over the run"
                  />
                ) : (
                  <Notice>Needs a few more games.</Notice>
                )}
              </Card>
            </div>
          </div>

          <Card
            title="By card played"
            note="Mean think time per turn, by the card that ended up played. More highlighted = slower; fewer than 20 turns aren't shaded."
          >
            <ThinkByCardTable rows={rows} />
          </Card>

          <Card
            title="Think time per turn"
            note="Time spent inside the bot's own methods on a turn it played. Median and p95 are accurate to about 12%."
          >
            <PerfTable rows={rows} />
          </Card>
        </>
      )}
    </section>
  );
}

const point = (y: number | null): TimePoint => (y == null ? null : { y });

// Think time per turn against a step (cycle or round number), one line per row.
export function ByStep({
  rows,
  steps,
  name,
}: {
  rows: Row[];
  steps: (t: NonNullable<Line["think"]>) => [number, Timing][];
  name: string;
}) {
  const byRow = rows.map((r) => new Map(r.line.think ? steps(r.line.think).filter(([, t]) => t.n >= MIN_TURNS) : []));
  const xs = [...new Set(byRow.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
  if (!xs.length) return <Notice>Needs a few more games.</Notice>;
  return (
    <TimeLines
      xs={xs}
      series={rows.map((r, i) => ({
        label: r.label,
        color: r.color,
        points: xs.map((x) => {
          const t = byRow[i].get(x);
          return t ? { y: t.mean, lo: t.lo, hi: t.hi, n: t.n } : null;
        }),
      }))}
      xLabel={String}
      tipTitle={(x) => `${name} ${x}`}
      ariaLabel={`Think time per turn by ${name.toLowerCase()}`}
    />
  );
}
