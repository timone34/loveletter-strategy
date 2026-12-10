import { Notice } from "@/components/Notice";
import type { Line, Timing } from "@/sims/types";
import { TimeLines } from "../charts/TimeLines";
import type { Row } from "./shared";

const MIN_TURNS = 30; // a cycle or round with fewer turns than this is left off the line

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
