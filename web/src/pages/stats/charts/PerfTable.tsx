import { Hint } from "@/components/Hint";
import { count, pct, secs } from "../../../sims/format";
import type { Line } from "../../../sims/types";
import { useDim } from "./focus";

// Think time per turn, one row per player (or bot, or seat): the numbers
// behind the Performance charts. Median and p95 are read from log buckets
// (accurate to ~12%); mean, max and totals are exact. The share bar is each
// row's part of all the bots' thinking in the run.
// Same table look as All numbers (dashboard/numbers.tsx).

export function PerfTable({ rows }: { rows: { label: string; color: string; line: Line }[] }) {
  const all = rows.reduce((s, r) => s + (r.line.think?.turn.total ?? 0), 0);
  const dim = useDim();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-label tabular-nums [&_td]:text-right [&_td,&_th]:border-b [&_td,&_th]:px-3 [&_td,&_th]:py-2 [&_td,&_th]:whitespace-nowrap">
        <thead className="[&_th]:text-right [&_th]:text-tiny [&_th]:font-semibold [&_th]:text-muted-foreground [&_th:first-child]:text-left">
          <tr>
            <th />
            <th>Turns</th>
            <Hint text="Mean think time per turn, with its 95% interval">
              <th>Mean (95%)</th>
            </Hint>
            <th>Median</th>
            <Hint text="95% of turns took less than this">
              <th>p95</th>
            </Hint>
            <th>Slowest</th>
            <th>Total</th>
            <th>Share of bot time</th>
          </tr>
        </thead>
        <tbody className="[&_th]:text-left [&_th]:font-medium">
          {rows.map(({ label, color, line }, i) => {
            const t = line.think?.turn;
            const share = t && all ? t.total / all : null;
            return (
              <tr key={label} className="transition-opacity" style={{ opacity: dim(i) }}>
                <th scope="row">
                  <span
                    className="mr-2 inline-block size-2.5 rounded-full align-middle"
                    style={{ background: color }}
                  />
                  {label}
                </th>
                <td>{t ? count(t.n) : "–"}</td>
                <td>{t ? `${secs(t.mean)} (${secs(t.lo)}–${secs(t.hi)})` : "–"}</td>
                <td>{secs(t?.median)}</td>
                <td>{secs(t?.p95)}</td>
                <td>{secs(t?.max)}</td>
                <td>{secs(t?.total)}</td>
                <td>
                  <span className="inline-flex min-w-28 items-center justify-end gap-2">
                    <span className="inline-block h-2 w-16 overflow-hidden rounded-xs bg-(--neutral)">
                      <span className="block h-full" style={{ width: `${(share ?? 0) * 100}%`, background: color }} />
                    </span>
                    <span>{pct(share)}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
