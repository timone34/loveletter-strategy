import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/Field";
import { cn } from "@/lib/utils";
import { count } from "@/sims/format";
import type { RunRecord } from "@/sims/types";
import { findInRun, type Moment } from "./api";
import { PRESETS } from "./presets";

type Props = {
  runs: RunRecord[]; // finished runs that kept their games
  run: string | null; // the chosen run's id
  onRun: (id: string) => void;
  onOpen: (moment: Moment) => void; // load this moment's game into the editor
  opened: Moment | null; // the one loaded last, marked in the list
};

// "Find in a run": search a run's saved games for one kind of move, e.g.
// someone playing the Princess, and open a match on the table. A search is a
// regular expression on one turn's LLN move (presets.ts has the presets).
export function FindMoments({ runs, run, onRun, onOpen, opened }: Props) {
  const [move, setMove] = useState(PRESETS[0].move);
  // the results, with the run they're from: another run's results aren't shown
  const [results, setResults] = useState<{ run: string; total: number; moments: Moment[] } | null>(null);
  const found = results && results.run === run ? results : null;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const search = (pattern = move) => {
    if (!run || !pattern.trim()) return;
    setBusy(true);
    setError(null);
    findInRun(run, pattern.trim())
      .then((r) => setResults({ run, ...r }))
      .catch((e: Error) => {
        setResults(null);
        setError(e.message);
      })
      .finally(() => setBusy(false));
  };

  if (!runs.length) {
    return (
      <p className="text-small text-muted-foreground">
        No run kept its games yet. Turn on <strong className="text-foreground">Keep the games as LLN</strong> when you
        start a simulation, and its moments can be searched here.
      </p>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <Field label="Run">
        <Select value={run ?? undefined} onValueChange={onRun}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Pick a run" />
          </SelectTrigger>
          <SelectContent>
            {runs.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.config.name} · {count(r.progress.done)} games
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field
        label="Move"
        htmlFor="find-move"
        hint="An LLN move, as a regular expression: \d is any seat, . any card, # a rejection."
      >
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Button
              key={p.move}
              type="button"
              size="sm"
              variant={move === p.move ? "default" : "outline"}
              className="rounded-full"
              onClick={() => {
                setMove(p.move);
                search(p.move);
              }}
              disabled={!run}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <Input
            id="find-move"
            value={move}
            onChange={(e) => setMove(e.target.value)}
            className="font-mono"
            spellCheck={false}
          />
          <Button type="submit" variant="outline" disabled={!run || busy}>
            <Search aria-hidden="true" /> Find
          </Button>
        </form>
      </Field>

      {error && <p className="text-small text-destructive">{error}</p>}
      {found && (
        <div className="flex min-h-0 flex-col gap-2">
          <p className="text-label text-muted-foreground" aria-live="polite">
            {found.total === 0
              ? "No turn in this run matches."
              : found.total > found.moments.length
                ? `${count(found.total)} turns match; the first ${found.moments.length}:`
                : `${count(found.total)} ${found.total === 1 ? "turn matches" : "turns match"}:`}
          </p>
          <ol className="-mx-2 max-h-72 min-h-0 overflow-auto">
            {found.moments.map((m) => {
              const on = opened && opened.game === m.game && opened.round === m.round && opened.cycle === m.cycle;
              return (
                <li key={`${m.game}.${m.round}.${m.cycle}.${m.seat}`}>
                  <button
                    type="button"
                    onClick={() => onOpen(m)}
                    aria-current={on || undefined}
                    className={cn(
                      "grid w-full grid-cols-[auto_1fr_auto] items-baseline gap-3 rounded-md px-2 py-1.5 text-left text-small",
                      "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      on && "bg-(--accent-soft)",
                    )}
                  >
                    <span className="text-label text-muted-foreground tabular-nums">
                      Game {m.game} · round {m.round}
                    </span>
                    <span className="truncate">
                      {m.player} <span className="text-muted-foreground">({m.strategy})</span>
                    </span>
                    <code className="font-mono text-label text-link">
                      {m.cycle}.{m.seat + 1}. {m.move}
                    </code>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
