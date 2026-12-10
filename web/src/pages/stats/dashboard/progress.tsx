import { Notice } from "@/components/Notice";
import { count } from "@/sims/format";
import { isActive, type RunRecord } from "@/sims/types";

// Above the stats: how far a running run is, or why there are no numbers
// (saved by an older version, or stopped with an error). Nothing for a
// finished run.
export function Progress({ run }: { run: RunRecord }) {
  if (run.status === "outdated") {
    return (
      <Notice>
        This run was saved by an older version of the stats (format {run.savedFormat}), so its numbers aren't shown. Its
        settings and seed are kept: Run again plays the same games and works them out the current way (as long as the
        bots haven't changed since).
      </Notice>
    );
  }
  if (run.status === "failed") return <Notice tone="error">This run stopped with an error: {run.error}</Notice>;
  if (!isActive(run)) return null;
  const { done, total } = run.progress;
  return (
    <div
      className="flex flex-col gap-2 rounded-xl border bg-card px-5 py-4"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <div className="flex justify-between text-label">
        <strong>{run.status === "queued" ? "Waiting for the run ahead…" : "Simulating…"}</strong>
        <span className="text-muted-foreground tabular-nums">
          {count(done)} / {count(total)} games
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-accent">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-(--motion-slow)"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
    </div>
  );
}
