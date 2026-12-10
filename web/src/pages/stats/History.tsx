import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Confirm, type Ask } from "@/components/Confirm";
import { MiniRates } from "@/components/MiniRates";
import { Loading, Notice } from "@/components/Notice";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { deleteRun, useRuns } from "@/sims/api";
import { count, duration, lineupText, when } from "@/sims/format";
import { isActive, type RunRecord } from "@/sims/types";

// The simulation history (/stats): every run, newest first. Click a row for
// its stats. Runs still going show their progress and update by themselves.
// Tick the checkboxes to delete (or stop) several runs at once; every delete
// asks first (Confirm, an AlertDialog).

export default function History() {
  const navigate = useNavigate();
  const { runs, error, reload } = useRuns();
  const [ask, setAsk] = useState<Ask | null>(null);

  // ids of the ticked rows; ids of runs that no longer exist are ignored
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const selected = (runs ?? []).filter((r) => picked.has(r.id));
  const allPicked = !!runs?.length && selected.length === runs.length;

  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(runs?.map((r) => r.id)));

  const remove = (run: RunRecord) =>
    setAsk(
      isActive(run)
        ? {
            title: `Stop “${run.config.name}”?`,
            body: "It stops where it is and leaves the history; the games played so far are lost.",
            action: "Stop",
            run: async () => {
              await deleteRun(run.id).catch(() => undefined);
              reload();
            },
          }
        : {
            title: `Delete “${run.config.name}”?`,
            body: "Its stats and saved games leave the history for good.",
            action: "Delete",
            run: async () => {
              await deleteRun(run.id).catch(() => undefined);
              reload();
            },
          },
    );

  const removeSelected = () => {
    const n = selected.length;
    const active = selected.filter(isActive).length;
    setAsk({
      title: `Delete ${n} simulation${n === 1 ? "" : "s"}?`,
      body: "They leave the history for good." + (active ? ` ${active} still going will be stopped.` : ""),
      action: `Delete ${n}`,
      run: async () => {
        await Promise.allSettled(selected.map((r) => deleteRun(r.id)));
        setPicked(new Set());
        reload();
      },
    });
  };

  return (
    <Page>
      <main className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-[clamp(20px,4vw,64px)] pt-8 pb-12">
        <PageHeader
          title="Simulation history"
          actions={
            <>
              {selected.length > 0 && (
                <Button type="button" variant="destructive" onClick={removeSelected}>
                  <Trash2 /> Delete {selected.length} selected
                </Button>
              )}
              <Button type="button" onClick={() => navigate("/new?mode=simulate")}>
                <Plus /> New simulation
              </Button>
            </>
          }
        >
          Every simulation you've run. Pick one to see its stats.
        </PageHeader>

        {error ? (
          <Notice
            tone="error"
            action={
              <Button type="button" variant="outline" size="sm" onClick={reload}>
                Try again
              </Button>
            }
          >
            {error} Start it from the project root with <code>uvicorn server:app --port 8000</code>.
          </Notice>
        ) : !runs ? (
          <Loading label="Loading runs" rows={4} height="h-14" />
        ) : !runs.length ? (
          <Notice
            action={
              <Button asChild variant="link" size="sm">
                <Link to="/new?mode=simulate">
                  Run the first one <ArrowRight />
                </Link>
              </Button>
            }
          >
            No simulations yet.
          </Notice>
        ) : (
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table className="text-label [&_td]:px-4 [&_td]:py-3 [&_th]:px-4">
              <TableHeader>
                <TableRow className="hover:bg-transparent [&_th]:text-tiny [&_th]:font-semibold [&_th]:tracking-wider [&_th]:text-muted-foreground [&_th]:uppercase">
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="Select all"
                      checked={allPicked ? true : selected.length ? "indeterminate" : false}
                      onCheckedChange={toggleAll}
                    />
                  </TableHead>
                  <TableHead className="w-full">Run</TableHead>
                  <TableHead className="min-w-[20rem]">Game win rates</TableHead>
                  <TableHead className="text-right">Games</TableHead>
                  <TableHead className="text-right">Rounds / game</TableHead>
                  <TableHead>Seed</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r) => (
                  <TableRow
                    key={r.id}
                    data-state={picked.has(r.id) ? "selected" : undefined}
                    className="cursor-pointer data-[state=selected]:bg-accent/60"
                    onClick={() => navigate(`/stats/${r.id}`)}
                  >
                    {/* the whole cell toggles, so a near-miss doesn't open the run */}
                    <TableCell
                      onClick={(e) => {
                        e.stopPropagation();
                        toggle(r.id);
                      }}
                    >
                      <Checkbox
                        aria-label={`Select ${r.config.name}`}
                        checked={picked.has(r.id)}
                        onCheckedChange={() => toggle(r.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </TableCell>
                    <TableCell className="max-w-0 min-w-64 whitespace-normal">
                      <Link
                        to={`/stats/${r.id}`}
                        className="text-small font-semibold hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {r.config.name}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
                        {r.config.measureTime && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="outline" className="h-4 px-1.5 text-[0.625rem] text-muted-foreground">
                                think time
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              Think time measured: this run has the Performance section (and ran about 20% slower)
                            </TooltipContent>
                          </Tooltip>
                        )}
                        {/* the lineup, unless the name already is the lineup */}
                        {r.config.name !== lineupText(r) && <span className="truncate">{lineupText(r)}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <MiniRates run={r} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {isActive(r) ? `${count(r.progress.done)} / ${count(r.progress.total)}` : count(r.config.games)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.stats?.roundsPerGame.mean?.toFixed(2) ?? "–"}
                    </TableCell>
                    <TableCell>
                      <code className="font-mono text-muted-foreground">{r.config.seed}</code>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{when(r.createdAt)}</div>
                      <div className={cn("mt-0.5 text-muted-foreground", r.status !== "done" && "mt-1")}>
                        {r.status === "done" ? (
                          <>
                            {duration(r.durationSec)}
                            {r.durationSec ? ` · ${count(Math.round(r.config.games / r.durationSec))} games/s` : ""}
                          </>
                        ) : (
                          <StatusBadge status={r.status} />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(r);
                        }}
                      >
                        {isActive(r) ? "Stop" : "Delete"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </main>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </Page>
  );
}
