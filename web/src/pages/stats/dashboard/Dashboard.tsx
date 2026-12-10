// One simulation's stats, as a dashboard (/stats/<id>). While the run is
// going, useRun polls and every chart redraws with the games so far.
//
// Layout: a sidebar on the left with
//   - what this run is (name, which you can edit; lineup, settings),
//   - the views as vertical tabs (Overview, Cards, Luck, Performance, All numbers),
//   - the standings, which double as the legend of every chart: hover a row to
//     highlight that line everywhere, click to keep it highlighted,
//   - what you can do with the run (run again, edit, download, delete).
// The main area shows one view (views.tsx), with the one switch that applies to
// all of them on top: by player, by bot or by seat. The view is kept in the URL
// (?view=cards), so a link or a reload lands on the same view.

import {
  Dices,
  Download,
  Gauge,
  Layers,
  LayoutDashboard,
  Pencil,
  RotateCcw,
  Search,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { Confirm, type Ask } from "@/components/Confirm";
import { Hint } from "@/components/Hint";
import { Loading, Notice } from "@/components/Notice";
import { Page } from "@/components/Page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { deleteRun, llnUrl, renameRun, startRun, useRun } from "@/sims/api";
import { count, editable, lineLabel, lineupText, seriesColor, when } from "@/sims/format";
import { isActive, type RunRecord } from "@/sims/types";
import { Progress } from "./progress";
import { Caps } from "./parts";
import { FocusContext, pc, type Row } from "./shared";
import { CardsView, LuckView, NumbersView, OverviewView, PerformanceView } from "./views";
import "../charts/charts.css";

type Group = "players" | "bots" | "seats";

const VIEWS: { id: string; label: string; icon: LucideIcon; title: string; blurb: string }[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    title: "Overview",
    blurb: "Who won, by how much, and whether it's more than luck.",
  },
  {
    id: "cards",
    label: "Cards",
    icon: Layers,
    title: "How the cards were played",
    blurb: "Guard guesses, Priest looks, Barons and the choice between two cards.",
  },
  {
    id: "luck",
    label: "Luck",
    icon: Dices,
    title: "Luck of the deal",
    blurb: "What the game hands out: the card dealt, the turn order, the seat.",
  },
  {
    id: "performance",
    label: "Performance",
    icon: Gauge,
    title: "Performance",
    blurb: "How fast the bots think, and where the run's time went.",
  },
  {
    id: "numbers",
    label: "All numbers",
    icon: Table2,
    title: "All numbers",
    blurb: "Every number behind the charts, in tables.",
  },
];

export default function Dashboard() {
  const { id } = useParams();
  const { run, error, setRun } = useRun(id);
  const [params, setParams] = useSearchParams();
  const [group, setGroup] = useState<Group>("players");
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);

  if (error || !run) {
    return (
      <Page>
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-12">
          {error ? <Notice tone="error">{error}</Notice> : <Loading label="Loading the run" rows={3} height="h-24" />}
          <Button asChild variant="link" size="sm" className="self-start px-0">
            <Link to="/stats">All runs</Link>
          </Button>
        </main>
      </Page>
    );
  }

  const view = VIEWS.some((v) => v.id === params.get("view")) ? params.get("view")! : "overview";
  const current = VIEWS.find((v) => v.id === view)!;
  const stats = run.stats;
  const hasDuplicates = new Set(run.config.players.map((p) => p.bot)).size < run.config.players.length;
  const shown: Group = group === "bots" && !hasDuplicates ? "players" : group;
  const rows: Row[] = (stats ? stats[shown] : []).map((line, i) => ({
    line,
    label: lineLabel(line, run),
    sub: shown === "players" && line.bot ? (run.botNames[line.bot] ?? line.bot) : undefined,
    color: seriesColor(i),
  }));
  const switchGroup = (g: Group) => {
    setGroup(g);
    setHover(null);
    setPinned(null); // the rows are different lines now
  };

  return (
    <Page>
      <FocusContext.Provider value={hover ?? pinned}>
        <Tabs
          orientation="vertical"
          value={view}
          onValueChange={(v) => setParams(v === "overview" ? {} : { view: v }, { replace: true })}
          className="mx-auto grid w-full max-w-[1680px] grid-cols-1 items-start gap-6 px-6 pt-6 pb-12 lg:grid-cols-[16rem_minmax(0,1fr)]"
        >
          {/* ----- Sidebar ----- */}
          <aside className="flex flex-col gap-6 lg:sticky lg:top-4">
            <RunIdentity run={run} onRenamed={setRun} />

            <TabsList className="h-auto w-full gap-0.5 bg-transparent p-0">
              {VIEWS.map((v) => (
                <TabsTrigger
                  key={v.id}
                  value={v.id}
                  className="h-9 w-full flex-none gap-2.5 rounded-lg px-3 text-small data-[state=active]:bg-muted data-[state=active]:font-semibold dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-muted"
                >
                  <v.icon />
                  {v.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {stats && rows.length > 0 && (
              <Standings
                rows={rows}
                focus={hover ?? pinned}
                pinned={pinned}
                onHover={setHover}
                onPin={(i) => setPinned(pinned === i ? null : i)}
              />
            )}

            <Actions run={run} />
          </aside>

          {/* ----- Main area ----- */}
          <main className="flex min-w-0 flex-col gap-5">
            <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-4">
              <div className="flex flex-col gap-1">
                <h1 className="text-section leading-tight font-semibold tracking-tight">{current.title}</h1>
                <p className="text-small text-muted-foreground">{current.blurb}</p>
              </div>
              {stats && (
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={shown}
                  onValueChange={(v) => v && switchGroup(v as Group)}
                  aria-label="Show the numbers by"
                >
                  <ToggleGroupItem value="players">By player</ToggleGroupItem>
                  {hasDuplicates && <ToggleGroupItem value="bots">By bot</ToggleGroupItem>}
                  <ToggleGroupItem value="seats">By seat</ToggleGroupItem>
                </ToggleGroup>
              )}
            </header>

            <Progress run={run} />

            {stats ? (
              <>
                <TabsContent value="overview">
                  <OverviewView run={run} stats={stats} rows={rows} group={shown} />
                </TabsContent>
                <TabsContent value="cards">
                  <CardsView run={run} stats={stats} rows={rows} group={shown} />
                </TabsContent>
                <TabsContent value="luck">
                  <LuckView run={run} stats={stats} rows={rows} group={shown} />
                </TabsContent>
                <TabsContent value="performance">
                  <PerformanceView run={run} stats={stats} rows={rows} group={shown} />
                </TabsContent>
                <TabsContent value="numbers">
                  <NumbersView run={run} stats={stats} rows={rows} group={shown} />
                </TabsContent>
              </>
            ) : (
              <p className="text-small text-muted-foreground">
                {run.status === "outdated"
                  ? "Saved by an older version of the stats. Run it again (same seed) for numbers."
                  : "Waiting for the first game…"}
              </p>
            )}
          </main>
        </Tabs>
      </FocusContext.Provider>
    </Page>
  );
}

// Name (click to edit), lineup and settings of the run.
function RunIdentity({ run, onRenamed }: { run: RunRecord; onRenamed: (run: RunRecord) => void }) {
  const c = run.config;
  const [problem, setProblem] = useState<string | null>(null);
  const rename = (name: string) => {
    if (!name.trim() || name === c.name) return;
    renameRun(run.id, name.trim())
      .then(onRenamed)
      .catch((e: Error) => setProblem(e.message));
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-label">
        <Link to="/stats" className="text-muted-foreground hover:text-foreground">
          History
        </Link>
      </p>
      {/* the name is an input that looks like a title: edit it in place, Enter or click away to save */}
      <label className="group relative -mx-2 block">
        <span className="sr-only">Run name</span>
        <textarea
          key={c.name}
          rows={1}
          defaultValue={c.name}
          maxLength={60}
          className="block field-sizing-content w-full resize-none rounded-md border border-transparent bg-transparent px-2 py-0.5 pr-7 text-title leading-tight font-semibold tracking-tight [overflow-wrap:anywhere] transition-colors outline-none hover:border-border focus:border-ring focus:bg-card"
          onBlur={(e) => rename(e.target.value.replace(/\s+/g, " "))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <Pencil
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-2 size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
        />
      </label>
      {problem && <p className="text-label text-error-foreground">{problem}</p>}
      {c.name !== lineupText(run) && <p className="text-label text-muted-foreground">{lineupText(run)}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-label">
        <dt className="text-muted-foreground">Played</dt>
        <dd>{when(run.createdAt)}</dd>
        <dt className="text-muted-foreground">Games</dt>
        <dd>
          {count(c.games)}, first to {c.targetRoundWins}
        </dd>
        <dt className="text-muted-foreground">Seats</dt>
        <dd>{c.rotateSeats ? "rotate every game" : "fixed"}</dd>
        <dt className="text-muted-foreground">Seed</dt>
        <dd className="truncate font-mono">{c.seed}</dd>
        {c.measureTime && (
          <>
            <dt className="text-muted-foreground">Timing</dt>
            <dd>think time measured</dd>
          </>
        )}
      </dl>
    </div>
  );
}

// The lines ranked by game win rate: also the legend of every chart. Hover a
// row to highlight that line in every chart; click to keep it highlighted.
function Standings({
  rows,
  focus,
  pinned,
  onHover,
  onPin,
}: {
  rows: Row[];
  focus: number | null;
  pinned: number | null;
  onHover: (i: number | null) => void;
  onPin: (i: number) => void;
}) {
  const ranked = rows
    .map((row, i) => ({ row, i }))
    .sort((x, y) => (y.row.line.gameWinRate?.p ?? -1) - (x.row.line.gameWinRate?.p ?? -1));
  const top = Math.max(...rows.map((r) => r.line.gameWinRate?.hi ?? 0), 0.3);
  return (
    <section className="flex flex-col gap-2" aria-label="Standings">
      <div className="flex items-baseline justify-between">
        <Caps>Standings</Caps>
        <span className="text-tiny text-muted-foreground">games won</span>
      </div>
      <ol className="flex flex-col gap-0.5" onPointerLeave={() => onHover(null)}>
        {ranked.map(({ row, i }, rank) => {
          const r = row.line.gameWinRate;
          return (
            <li key={row.label}>
              <button
                type="button"
                className={`grid w-full grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-2 py-1.5 text-left transition-[opacity,background-color] duration-(--motion-fast) ${
                  pinned === i ? "bg-muted" : "hover:bg-muted/60"
                }`}
                style={{ opacity: focus == null || focus === i ? 1 : 0.45 }}
                onPointerEnter={() => onHover(i)}
                onFocus={() => onHover(i)}
                onBlur={() => onHover(null)}
                onClick={() => onPin(i)}
                aria-pressed={pinned === i}
              >
                <span className="text-label text-muted-foreground tabular-nums">{rank + 1}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="size-2.5 flex-none rounded-full" style={{ background: row.color }} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="text-small font-medium [overflow-wrap:anywhere]">{row.label}</span>
                    {row.sub && (
                      <span className="text-tiny [overflow-wrap:anywhere] text-muted-foreground">{row.sub}</span>
                    )}
                  </span>
                </span>
                <span className="text-small font-semibold tabular-nums">{pc(r?.p)}</span>
                {/* the rate on a 0..top track, under the name */}
                <span />
                <span className="col-span-2 mt-1 h-1 rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${((r?.p ?? 0) / top) * 100}%`, background: row.color }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-tiny text-muted-foreground">Hover to highlight in every chart, click to keep it.</p>
    </section>
  );
}

// Run again (same seed), edit the settings, download the games, delete
// (asks first).
function Actions({ run }: { run: RunRecord }) {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const act = (fn: () => Promise<unknown>) => () => {
    setProblem(null);
    fn().catch((e: Error) => setProblem(e.message));
  };
  // same games: keep the seed, but a lineup name the server made stays automatic
  const runAgain = act(async () =>
    navigate(`/stats/${(await startRun({ ...editable(run.config), seed: run.config.seed })).id}`),
  );
  const remove = () =>
    setAsk({
      title: isActive(run) ? "Stop this simulation?" : `Delete “${run.config.name}”?`,
      body: isActive(run)
        ? "It stops where it is and leaves the history; the games played so far are lost."
        : "Its stats and saved games leave the history for good.",
      action: isActive(run) ? "Stop" : "Delete",
      run: act(async () => {
        await deleteRun(run.id);
        navigate("/stats");
      }),
    });

  return (
    <div className="flex flex-col gap-2 border-t pt-4">
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" onClick={runAgain}>
          <RotateCcw aria-hidden="true" />
          Run again
        </Button>
        <Button size="sm" variant="outline" onClick={() => navigate("/new", { state: { run: run.config } })}>
          Edit & run
        </Button>
        {run.hasLln && (
          <Hint text="Every game as plain-text LLN (kept compressed on disk)">
            <Button size="sm" variant="outline" asChild>
              <a href={llnUrl(run.id)} download>
                <Download aria-hidden="true" />
                LLN
              </a>
            </Button>
          </Hint>
        )}
        {run.hasLln && run.status === "done" && (
          <Hint text="Search the games for a moment (e.g. someone plays the Princess) and replay it on the table">
            <Button size="sm" variant="outline" asChild>
              <Link to={`/replay?run=${run.id}`}>
                <Search aria-hidden="true" />
                Find a moment
              </Link>
            </Button>
          </Hint>
        )}
        <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={remove}>
          {isActive(run) ? "Stop" : "Delete"}
        </Button>
      </div>
      {problem && (
        <p className="rounded-lg bg-error px-3 py-2 text-label text-error-foreground" role="alert">
          {problem}
        </p>
      )}
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
