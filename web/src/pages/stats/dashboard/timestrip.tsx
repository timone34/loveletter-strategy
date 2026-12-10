import { type PointerEvent, type FocusEvent } from "react";
import { count, secs } from "@/sims/format";
import type { Timing } from "@/sims/types";
import { useTooltip } from "../charts/hooks";
import { TipRow } from "../charts/TipRow";
import { useDim, type Row } from "./shared";

// Think time per turn, one row per line, on a log scale: bot times run from
// nanoseconds to milliseconds, and within one bot most turns are quick with a
// long slow tail. Each row shows
//   - a band from the median to the p95 (where most turns fall, and the tail),
//   - the median as a dot,
//   - the mean as a diamond with its 95% interval: when it sits far right of
//     the median, a few slow turns carry the average.
// Medians and p95s are read from log buckets (stats/timing.py), to ~12%.

const SUBTICKS = [1, 2, 5];

export function TimeStrip({ rows, get }: { rows: Row[]; get: (row: Row) => Timing | null | undefined }) {
  const tip = useTooltip();
  const dim = useDim();
  const times = rows.map(get);
  const vals = times.flatMap((t) => (t ? [t.median, t.p95, t.lo, t.hi] : [])).filter((v) => v > 0);
  if (!vals.length) return <p className="text-small text-muted-foreground">Think time wasn't measured.</p>;

  // whole decades from below the fastest to above the slowest; ticks at 1, 2, 5 of each
  const e0 = Math.floor(Math.log10(Math.min(...vals)));
  const e1 = Math.ceil(Math.log10(Math.max(...vals)));
  const at = (v: number) => `${((Math.log10(Math.max(v, 10 ** e0)) - e0) / (e1 - e0)) * 100}%`;
  const ticks: { v: number; major: boolean }[] = [];
  for (let e = e0; e <= e1; e++)
    for (const m of SUBTICKS) if (e < e1 || m === 1) ticks.push({ v: m * 10 ** e, major: m === 1 });
  const labelled = ticks.filter((t) => t.major || ticks.length <= 7);

  return (
    <div className="chart flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded-sm bg-foreground/15" /> median to p95
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-foreground/80" /> median
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rotate-45 bg-foreground/80" /> mean, 95% interval
        </span>
      </div>
      <div className="grid grid-cols-[minmax(8rem,11rem)_minmax(0,1fr)_6.5rem] items-center gap-x-4 gap-y-1.5">
        {rows.map((row, i) => {
          const t = times[i];
          const show = (e: PointerEvent | FocusEvent) =>
            t &&
            tip.show(
              e,
              <>
                <div className="tip__title">{row.label}: think time per turn</div>
                <TipRow color={row.color} value={secs(t.median)} label="median" />
                <TipRow value={secs(t.mean)} label={`mean (${secs(t.lo)} – ${secs(t.hi)})`} />
                <TipRow value={secs(t.p95)} label="p95: 1 turn in 20 is slower" />
                <TipRow value={secs(t.max)} label="slowest turn" />
                <div className="tip__note">
                  {count(t.n)} turns · {secs(t.total)} in all
                </div>
              </>,
            );
          return (
            <div key={row.label} className="contents">
              <span className="flex min-w-0 items-center gap-2" style={{ opacity: dim(i) }}>
                <span className="size-2.5 flex-none rounded-full" style={{ background: row.color }} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-small font-medium [overflow-wrap:anywhere]">{row.label}</span>
                  {row.sub && (
                    <span className="text-tiny [overflow-wrap:anywhere] text-muted-foreground">{row.sub}</span>
                  )}
                </span>
              </span>
              <span
                className="relative h-8 outline-none"
                style={{ opacity: dim(i) }}
                tabIndex={0}
                onPointerMove={show}
                onFocus={show}
                onPointerLeave={tip.hide}
                onBlur={tip.hide}
              >
                {ticks.map((tk) => (
                  <span
                    key={tk.v}
                    className={`absolute inset-y-0 w-px ${tk.major ? "bg-border" : "bg-border/50"}`}
                    style={{ left: at(tk.v) }}
                  />
                ))}
                {t && (
                  <>
                    <span
                      className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full"
                      style={{
                        left: at(t.median),
                        width: `calc(${at(t.p95)} - ${at(t.median)})`,
                        background: `color-mix(in oklab, ${row.color} 30%, transparent)`,
                      }}
                    />
                    <span
                      className="absolute top-1/2 h-px -translate-y-1/2 bg-foreground/70"
                      style={{ left: at(t.lo), width: `calc(${at(t.hi)} - ${at(t.lo)})` }}
                    />
                    <span
                      className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full ring-2 ring-card"
                      style={{ left: at(t.median), background: row.color }}
                    />
                    <span
                      className="absolute top-1/2 size-2.5 -translate-1/2 rotate-45 bg-foreground ring-2 ring-card"
                      style={{ left: at(t.mean) }}
                    />
                  </>
                )}
              </span>
              <span className="flex flex-col items-end leading-tight" style={{ opacity: dim(i) }}>
                <span className="text-small font-semibold tabular-nums">{t ? secs(t.median) : "–"}</span>
                <span className="text-tiny text-muted-foreground tabular-nums">{t ? `mean ${secs(t.mean)}` : ""}</span>
              </span>
            </div>
          );
        })}
        <span />
        <div className="relative h-4 text-tiny text-muted-foreground">
          {labelled.map((tk) => (
            <span
              key={tk.v}
              className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
              style={{ left: at(tk.v) }}
            >
              {secs(tk.v).replace(/\.0+ /, " ")}
            </span>
          ))}
        </div>
        <span />
      </div>
      {tip.node}
    </div>
  );
}
