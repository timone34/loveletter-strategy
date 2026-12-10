import { CircleCheck, CircleDashed } from "lucide-react";
import { GAME_CARDS } from "@/components/cardData";
import { useLineupSpeeds } from "@/sims/api";
import { count, duration, ORDINALS, secs } from "@/sims/format";
import type { RunRecord, Stats } from "@/sims/types";
import { ConvergenceChart } from "../charts/ConvergenceChart";
import { Histogram } from "../charts/Histogram";
import { PerfTable } from "../charts/PerfTable";
import { PhaseBar } from "../charts/PhaseBar";
import { DecisionTable, ThinkByCardTable } from "../charts/ThinkTables";
import { TimeHistogram } from "../charts/TimeHistogram";
import { TimeLines } from "../charts/TimeLines";
import { ByStep } from "./bystep";
import { timePhases } from "../phases";
import { NumbersTable } from "./numbers";
import { BaronPanel } from "./baron";
import { CardBars } from "./cardbars";
import { PairChoices } from "./choices";
import { LossBars } from "./losses";
import { Caps, Panel, Tile } from "./parts";
import { DeltaTable, Dumbbell, MeterList } from "./rates";
import { CARD_NAMES, ofN, pc, pts, type Row } from "./shared";
import { TimeStrip } from "./timestrip";

// The dashboard's views, one per tab in the sidebar. Every view gets the same
// rows (the page's "By player / bot / seat" switch) and draws them in the
// same colours, so a player is the same colour everywhere.

type Group = "players" | "bots" | "seats";
type ViewProps = { run: RunRecord; stats: Stats; rows: Row[]; group: Group };

const FAIR = 0.25;

// ---------------------------------------------------------------- Overview

export function OverviewView({ run, stats, rows, group }: ViewProps) {
  const ranked = [...rows].sort((x, y) => (y.line.gameWinRate?.p ?? -1) - (x.line.gameWinRate?.p ?? -1));
  const margin = Math.max(
    0,
    ...rows.map((r) => (r.line.gameWinRate ? (r.line.gameWinRate.hi - r.line.gameWinRate.lo) / 2 : 0)),
  );

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <Verdict ranked={ranked} group={group} className="xl:col-span-7" />
      <div className="grid grid-cols-2 gap-4 xl:col-span-5">
        <Tile
          label="Games"
          value={count(stats.games)}
          sub={`${count(stats.rounds)} rounds · first to ${run.config.targetRoundWins}`}
        />
        <Tile label="Margin of error" value={`±${(margin * 100).toFixed(1)}`} sub="pts on any game win rate (95%)" />
        <Tile
          label="Rounds per game"
          value={stats.roundsPerGame.mean?.toFixed(2) ?? "–"}
          sub={`shortest ${stats.roundsPerGame.min}, longest ${stats.roundsPerGame.max}`}
        />
        <Tile
          label="Run time"
          value={duration(run.durationSec)}
          sub={run.durationSec ? `${count(Math.round(stats.games / run.durationSec))} games a second` : "still running"}
        />
      </div>

      <Panel
        className="min-[1500px]:col-span-7 xl:col-span-12"
        title="Win rate against a fair 25%"
        note="Each bar runs from a fair 1 in 4 to the rate; the whisker is the 95% interval. A whisker clear of the 25% line: the difference isn't luck. A tied showdown counts as a round won for everyone in the tie."
      >
        <DeltaTable
          rows={rows}
          reference={FAIR}
          metrics={[
            {
              title: "Games won",
              get: (r) => ({ rate: r.line.gameWinRate, detail: ofN(r.line.gameWins, r.line.games, "games") }),
            },
            {
              title: "Rounds won",
              get: (r) => ({ rate: r.line.roundWinRate, detail: ofN(r.line.roundWins, r.line.rounds, "rounds") }),
            },
          ]}
        />
      </Panel>

      <Panel
        className="min-[1500px]:col-span-5 xl:col-span-12"
        title="Has it settled?"
        note="Game win rate after every stretch of games, with the 95% interval so far as a band. Flat lines with narrow bands: the run was long enough."
      >
        {stats.convergence && stats.convergence.length > 1 ? (
          <ConvergenceChart
            reference={FAIR}
            games={stats.convergence.map((pt) => pt.games)}
            series={rows.map((r, i) => ({
              label: r.label,
              color: r.color,
              points: stats.convergence!.map((pt) => pt[group][i]),
            }))}
          />
        ) : (
          <p className="text-small text-muted-foreground">Needs a few more games.</p>
        )}
      </Panel>

      <Panel
        className="xl:col-span-12"
        title="How rounds are lost"
        note="Every lost round, by what knocked the player out: still in at the showdown but beaten there, an opponent's card, or their own (their own Baron, Princing themselves while holding the Princess, playing the Princess)."
      >
        <LossBars rows={rows} />
      </Panel>
    </div>
  );
}

// The headline. A line only counts as the leader when its 95% interval is
// clear of every other line's; otherwise the top lines whose intervals overlap
// the best one's are "too close to call", named together.
function Verdict({ ranked, group, className }: { ranked: Row[]; group: Group; className?: string }) {
  const first = ranked[0];
  const r = first?.line.gameWinRate;
  if (!first || !r) return <div className={className} />;
  const unit = group === "players" ? "games" : "games per seat";
  // the lines that might really be the best: their interval reaches the leader's
  const top = ranked.filter((x) => x.line.gameWinRate && x.line.gameWinRate.hi >= r.lo);
  const rest = ranked.filter((x) => !top.includes(x) && x.line.gameWinRate);
  const clear = top.length === 1;
  const names = (xs: Row[]) =>
    xs.length <= 2
      ? xs.map((x) => x.label).join(" and ")
      : `${xs
          .slice(0, -1)
          .map((x) => x.label)
          .join(", ")} and ${xs[xs.length - 1].label}`;

  // how the top group compares with a fair 1 in 4: all clear of it, or not
  const above = top.every((x) => x.line.gameWinRate!.lo > FAIR);
  const below = top.every((x) => x.line.gameWinRate!.hi < FAIR);
  const vsFair = above ? "clearly above" : below ? "clearly below" : "within the noise of";
  const second = ranked[1];
  const s = second?.line.gameWinRate;

  return (
    <section
      className={`flex flex-col justify-between gap-5 rounded-xl border bg-card p-6 ${className ?? ""}`}
      aria-label="Verdict"
    >
      <Caps>{clear ? "Leader" : "No clear leader"}</Caps>
      {clear ? (
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-3 text-page leading-none font-semibold tracking-tight [font-variant-numeric:proportional-nums]">
            <span className="size-4 flex-none rounded-full" style={{ background: first.color }} />
            {first.label}
            <span className="text-muted-foreground">{pc(r.p)}</span>
          </p>
          <p className="text-small text-muted-foreground">
            {first.sub ? `${first.sub} · ` : ""}wins {pc(r.p)} of {unit}, 95% interval {pc(r.lo)} – {pc(r.hi)}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-section leading-tight font-semibold tracking-tight">
            {top.length === ranked.length ? "Too close to call" : `${names(top)}: too close to call`}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-small text-muted-foreground">
            {top.map((x) => (
              <li key={x.label} className="flex items-center gap-2">
                <span className="size-2.5 flex-none rounded-full" style={{ background: x.color }} />
                <span className="font-medium text-foreground">{x.label}</span>
                <span className="tabular-nums">
                  {pc(x.line.gameWinRate!.p)} ({pc(x.line.gameWinRate!.lo)} – {pc(x.line.gameWinRate!.hi)})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Claim
          ok={vsFair !== "within the noise of"}
          title={
            clear
              ? `${pts(r.p - FAIR)} on a fair 25%`
              : top.length === 2
                ? "Both against a fair 25%"
                : `All ${top.length} against a fair 25%`
          }
          text={
            clear
              ? `${vsFair[0].toUpperCase()}${vsFair.slice(1)} 25%: ${
                  vsFair === "within the noise of" ? "the interval includes it" : "the interval is clear of it"
                }.`
              : vsFair === "within the noise of"
                ? "Not all clear of 25%: at least one interval includes it."
                : `${top.length === 2 ? "Both" : "All"} ${vsFair} 25%: every interval is clear of it.`
          }
        />
        {clear && second && s ? (
          <Claim
            ok
            title={`${pts(r.p - s.p)} on ${second.label}`}
            text="Clearly ahead of everyone: the intervals don't overlap."
          />
        ) : rest.length > 0 ? (
          <Claim
            ok
            title={`Clearly ahead of ${names(rest)}`}
            text="Their intervals don't overlap. Between the top ones, more games would tell."
          />
        ) : (
          <Claim
            ok={false}
            title="Every interval overlaps"
            text="No line is clearly better than another. More games would tell."
          />
        )}
      </div>
    </section>
  );
}

function Claim({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-lg bg-muted/60 p-3">
      {ok ? (
        <CircleCheck className="mt-0.5 size-4 flex-none text-link" aria-label="yes" />
      ) : (
        <CircleDashed className="mt-0.5 size-4 flex-none text-muted-foreground" aria-label="not clear" />
      )}
      <div className="flex flex-col gap-0.5">
        <span className="text-small font-semibold">{title}</span>
        <span className="text-label text-muted-foreground">{text}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Cards

export function CardsView({ rows }: ViewProps) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <Panel
        className="xl:col-span-6"
        title="Guard guesses"
        note="Correct guesses out of the guesses that were checked (a Guard on a protected player checks nothing). The hollow dot is what pure card counting would have got on the same guesses: naming the likeliest card among the ones its player couldn't see. Beating it means the bot uses more than the face-up cards: a Priest look, a King swap."
      >
        <Dumbbell
          rows={rows}
          baselineLabel="Card counting"
          rateLabel="Actual"
          get={(r) => ({
            rate: r.line.guard.accuracy,
            baseline: r.line.guard.countingBest,
            detail: `${ofN(r.line.guard.correct, r.line.guard.correct + r.line.guard.incorrect, "right")} · ${count(r.line.guard.protected)} on a protected player`,
          })}
        />
      </Panel>

      <Panel
        className="xl:col-span-6"
        title="Priest looks used"
        note="After a Priest look, the next turn: a chance to use it (a Guard naming the seen card, or a Baron that wins against them, while they're still in and unprotected), and how often it was taken. Looks the player can't trust any more (the seen player has played that kind of card since, or was hit by a Prince or King) don't count."
      >
        <MeterList
          rows={rows}
          get={(r) => ({
            rate: r.line.priest.takenRate,
            detail: ofN(r.line.priest.taken, r.line.priest.chances, "chances"),
            note: `from ${count(r.line.priest.looks)} Priest looks`,
          })}
        />
      </Panel>

      <Panel
        className="xl:col-span-12"
        title="Barons"
        note="What the bot decides and what comes of it. Left: how its Barons went. Right: which card it kept beside the Baron when it played one, and under that how often a comparison with that card was won. The card kept mostly decides a comparison (a Guard never wins it, a Princess always does), so a good Baron player keeps high cards."
      >
        <BaronPanel rows={rows} />
      </Panel>

      <Panel
        className="xl:col-span-12"
        title="Card choices"
        note="For each pair of different cards held (lower card first): how often each was played, and how often the round was won after that choice. The gap bar points at the card that won more often: slate when the bot mostly plays that card, ochre when it mostly plays the other. ▲ marks the choice that won clearly more often (95% intervals apart). Not a controlled test: a bot picks a card for a reason (a Guard when it knows the target's card), so part of a gap is that reason. Pairs held fewer than 30 times are left out."
      >
        <PairChoices rows={rows} />
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- Luck

export function LuckView({ run, stats, rows }: ViewProps) {
  // the deal, pooled over every line: round win rate by the card dealt
  const pooled = GAME_CARDS.map((c) => {
    const rounds = rows.reduce((t, r) => t + (r.line.startCard[c.name]?.rounds ?? 0), 0);
    const wins = rows.reduce((t, r) => t + (r.line.startCard[c.name]?.wins ?? 0), 0);
    return { card: c.name, p: rounds ? wins / rounds : null };
  }).filter((x): x is { card: string; p: number } => x.p != null);
  const best = pooled.reduce((a, b) => (b.p > a.p ? b : a), pooled[0]);
  const worst = pooled.reduce((a, b) => (b.p < a.p ? b : a), pooled[0]);
  const order = stats.turnOrder;
  const firstMove = order.find((t) => t.position === 0)?.roundWinRate;
  const lastMove = order.find((t) => t.position === order.length - 1)?.roundWinRate;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="grid grid-cols-2 gap-4 xl:col-span-12 xl:grid-cols-4">
        <Tile
          label="Best card to be dealt"
          value={best ? pc(best.p, 0) : "–"}
          sub={best ? `${best.card}: rounds won when dealt it` : undefined}
        />
        <Tile
          label="Worst card to be dealt"
          value={worst ? pc(worst.p, 0) : "–"}
          sub={worst ? `${worst.card}: rounds won when dealt it` : undefined}
        />
        <Tile
          label="Moving first"
          value={firstMove && lastMove ? pts(firstMove.p - lastMove.p).replace(" pts", "") : "–"}
          sub="pts of round win rate, first mover over the dealer"
        />
        <Tile
          label="Tied rounds"
          value={count(stats.tiedRounds)}
          sub={`${pc(stats.tiedRounds / stats.rounds)} of rounds: a win for each tied player`}
        />
      </div>

      <Panel
        className="xl:col-span-7"
        title="Round win rate by the card dealt"
        note="How much the deal decides: the round win rate of a player dealt each card. Cards dealt fewer than 20 times aren't drawn."
      >
        <CardBars
          reference={FAIR}
          referenceLabel="fair 25%"
          what="rounds won when dealt it"
          series={rows.map((r) => ({
            label: r.label,
            color: r.color,
            values: Object.fromEntries(
              CARD_NAMES.map((card) => {
                const st = r.line.startCard[card];
                return [
                  card,
                  st?.rate && st.rounds >= 20
                    ? { p: st.rate.p, detail: `${r.label}: ${ofN(st.wins, st.rounds, "won")}` }
                    : null,
                ];
              }),
            ),
          }))}
        />
      </Panel>

      <Panel
        className="xl:col-span-5"
        title="Turn order"
        note="Round win rate by when you move in the round, whoever you are: the game's own first-mover advantage, and why seats rotate. The dealer changes every round (the last winner starts)."
      >
        <DeltaTable
          rows={order.map((t) => ({
            label: ORDINALS[t.position] ?? `Moves ${t.position + 1}th`,
            color: "var(--text-muted)",
            t,
          }))}
          focusable={false}
          reference={FAIR}
          metrics={[
            {
              title: "Rounds won",
              get: ({ t }) => ({ rate: t.roundWinRate, detail: ofN(t.roundWins, t.rounds, "rounds") }),
            },
          ]}
        />
      </Panel>

      <Panel
        className="xl:col-span-6"
        title="Rounds per game"
        note={`How long games lasted, first to ${run.config.targetRoundWins} round wins.`}
      >
        <Histogram data={stats.roundsPerGame.histogram} unit="rounds" />
      </Panel>

      <Panel
        className="xl:col-span-6"
        title="Seats"
        note="Win rate by seat, whoever sat there. Seat 1 deals the first round of each game, so seat 2 moves first in it; later rounds start with the last winner."
      >
        <DeltaTable
          rows={stats.seats.map((line, i) => ({ label: `Seat ${i + 1}`, color: "var(--text-muted)", line }))}
          focusable={false}
          reference={FAIR}
          metrics={[
            {
              title: "Games won",
              get: (r) => ({ rate: r.line.gameWinRate, detail: ofN(r.line.gameWins, r.line.games, "games") }),
            },
          ]}
        />
        <p className="text-label text-muted-foreground">
          {run.config.rotateSeats
            ? "Seats rotated every game, so every bot sat in every seat equally."
            : "Fixed seats: each bot kept its seat, so a seat's luck is part of its bot's numbers."}
        </p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- Performance

export function PerformanceView({ run, stats, rows, group }: ViewProps) {
  const speeds = useLineupSpeeds();
  const t = timePhases(run, stats, speeds);
  if (!t) return <p className="text-small text-muted-foreground">This run is from before performance was measured.</p>;
  const { phases, mPlay, wall, timing, perf } = t;
  const m = timing.machine;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="grid grid-cols-2 gap-4 xl:col-span-12 xl:grid-cols-4">
        <Tile
          label="Simulation time"
          value={duration(wall)}
          sub={`play ${secs(timing.playSec)} · stats ${secs(timing.countSec)} · LLN ${secs(timing.llnSec)}`}
        />
        <Tile
          label="Games per second"
          value={wall > 0 ? count(Math.round(stats.games / wall)) : "–"}
          sub={`${secs(wall / stats.games)} a game, whole run`}
        />
        <Tile
          label="Game time"
          value={perf ? secs(perf.gameTime.median) : "–"}
          sub={perf ? `median · p95 ${secs(perf.gameTime.p95)}` : "think time not measured"}
        />
        <Tile
          label="Bots' share"
          value={perf ? pc(perf.think / perf.total) : "–"}
          sub="of game time; the rest is the engine"
        />
      </div>

      <Panel
        className="xl:col-span-12"
        title="Where the time went"
        note="The whole run, from the first game to the last. Striped parts: what measuring think time cost, taken out of the part next to it. Hover a part for seconds."
      >
        <PhaseBar phases={phases} />
        <p className="text-label text-muted-foreground">
          Wall time on {m.cpu || "an unknown CPU"}
          {m.cores ? ` (${m.cores} cores)` : ""}, {m.system}, Python {m.python}. Compare bots within a run, or runs on
          the same machine.
          {perf &&
            !mPlay &&
            " What the stopwatch costs during play is still inside Engine (no untimed run of this lineup to compare with)."}
        </p>
      </Panel>

      {!perf ? (
        <p className="text-small text-muted-foreground xl:col-span-12">
          Think time wasn't measured for this run. Turn on “Measure think time” in the setup (Edit & run).
        </p>
      ) : (
        <>
          <Panel
            className="xl:col-span-6"
            title="Think time per turn"
            note="Time spent inside the bot's own methods on a turn it played, on a log scale. Median and p95 are accurate to about 12%."
          >
            <TimeStrip rows={rows} get={(r) => r.line.think?.turn} />
          </Panel>
          <Panel
            className="xl:col-span-6 [&_td]:whitespace-nowrap [&_thead_th]:whitespace-nowrap"
            title="By decision"
            note="Mean time per call: which card to play (every turn), which target (cards that have one), which card to name for a Guard. More highlighted = slower."
          >
            <DecisionTable rows={rows} />
          </Panel>

          <Panel
            className="xl:col-span-6"
            title="Think time by cycle"
            note="Mean per turn by the turn's cycle (1 = everyone's first turn of the round). Bands are the 95% interval."
          >
            <ByStep rows={rows} steps={(th) => th.byCycle.map((c) => [c.cycle, c])} name="Cycle" />
          </Panel>
          <Panel
            className="xl:col-span-6"
            title="Think time over the run"
            note="Think time per turn in each stretch of the run. A line that climbs: a bot that slows down as it plays more games."
          >
            {perf.overTime && perf.overTime.length > 1 ? (
              <TimeLines
                xs={perf.overTime.map((p) => p.games)}
                series={rows.map((r, i) => ({
                  label: r.label,
                  color: r.color,
                  points: perf.overTime!.map((p) => (p[group][i] == null ? null : { y: p[group][i]! })),
                }))}
                xLabel={(g) => count(g)}
                tipTitle={(g) => `Games up to ${count(g)}`}
                ariaLabel="Think time per turn over the run"
              />
            ) : (
              <p className="text-small text-muted-foreground">Needs a few more games.</p>
            )}
          </Panel>

          <Panel className="xl:col-span-5" title="Game time" note="How long each game took, engine and bots together.">
            {perf.gameHistogram && (
              <TimeHistogram bins={perf.gameHistogram} median={perf.gameTime.median} p95={perf.gameTime.p95} />
            )}
          </Panel>
          <Panel
            className="xl:col-span-7 [&_td]:whitespace-nowrap [&_thead_th]:whitespace-nowrap"
            title="By card played"
            note="Mean think time per turn, by the card that ended up played. More highlighted = slower."
          >
            <ThinkByCardTable rows={rows} />
          </Panel>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- All numbers

export function NumbersView({ stats, rows }: ViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Outcome and play" note="Every number behind the charts. Rates with their 95% interval.">
        <NumbersTable rows={rows} stats={stats} />
      </Panel>
      {rows.some((r) => r.line.think) && (
        <Panel title="Think time per turn" note="Median and p95 are accurate to about 12%.">
          <PerfTable rows={rows} />
        </Panel>
      )}
    </div>
  );
}
