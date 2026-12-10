import { Hint } from "@/components/Hint";
import { cn } from "@/lib/utils";
import { pct, seriesColor } from "@/sims/format";
import type { RunRecord } from "@/sims/types";

// Each player's game win rate as a short labelled bar, in seat order. The
// track runs 0-50%, so the fair 25% line (the tick) sits in the middle.
// Runs without stats (failed, outdated, just started) show why instead.
export function MiniRates({ run, className }: { run: RunRecord; className?: string }) {
  if (!run.stats) {
    const why =
      run.status === "failed"
        ? run.error
        : run.status === "outdated"
          ? "Saved by an older version: open it to run it again."
          : "–";
    return <span className={cn("text-label text-muted-foreground", className)}>{why}</span>;
  }
  return (
    <div className={cn("grid grid-cols-[auto_minmax(4rem,1fr)_3rem] items-center gap-x-3 gap-y-0.5", className)}>
      {run.stats.players.map((p, i) => (
        <div key={p.name} className="contents text-label">
          <Hint text={`${p.name} (${run.botNames[p.bot ?? ""] ?? p.bot})`} side="left">
            <span className="truncate font-medium">{p.name}</span>
          </Hint>
          <span className="relative h-1.5 rounded-full bg-muted">
            <span
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${Math.min(1, (p.gameWinRate?.p ?? 0) * 2) * 100}%`, background: seriesColor(i) }}
            />
            <span className="absolute -inset-y-0.5 left-1/2 w-px bg-foreground/50" />
          </span>
          <span className="text-right text-muted-foreground tabular-nums">{pct(p.gameWinRate?.p)}</span>
        </div>
      ))}
    </div>
  );
}
