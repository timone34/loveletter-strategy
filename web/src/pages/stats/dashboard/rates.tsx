import { Fragment, type FocusEvent, type PointerEvent } from "react";
import type { Rate } from "@/sims/types";
import { useTooltip } from "../charts/hooks";
import { niceStep } from "../charts/scale";
import { TipRow } from "../charts/TipRow";
import { pc, pts, useDim, type Row } from "./shared";

// Rates drawn as rows: one per line, the label on the left, the mark in the
// middle, the figure on the right. HTML, not SVG: the marks are positioned in %
// of their track, so they stay crisp at any width.
//
//   DeltaTable  difference from a reference (a fair 25%): a bar from the
//               reference to the rate, the 95% interval as a whisker. Several
//               metrics side by side share the rows (games won | rounds won).
//   Dumbbell    from a baseline to the rate: Guard accuracy against what pure
//               card counting would have got on the same guesses.
//   MeterList   a share out of 100%, as a bar on a full-width track.

// ---------- shared ----------

type Cell = { rate: Rate; detail: string; note?: string }; // note: an extra tooltip line

// Where v sits on a track from a to b, in %.
const at = (v: number, a: number, b: number) => `${((v - a) / (b - a)) * 100}%`;

// Ticks for an axis from a to b (rates 0-1), about `count` of them.
function ticks(a: number, b: number, count = 4) {
  const step = niceStep(b - a, count);
  const out: number[] = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

// On a narrow plot (two charts side by side on a small screen) only the end
// ticks keep their label, so the labels don't run into each other.
function Axis({ a, b, values, strong }: { a: number; b: number; values: number[]; strong?: number }) {
  return (
    <div className="@container relative h-4 text-tiny text-muted-foreground">
      {values.map((v, i) => (
        <span
          key={v}
          className={`absolute -translate-x-1/2 tabular-nums ${v === strong ? "font-semibold text-foreground" : ""} ${i > 0 && i < values.length - 1 ? "@max-[9rem]:hidden" : ""}`}
          style={{ left: at(v, a, b) }}
        >
          {pc(v, 0)}
        </span>
      ))}
    </div>
  );
}

function Grid({ a, b, values, strong }: { a: number; b: number; values: number[]; strong?: number }) {
  return (
    <>
      {values.map((v) => (
        <span
          key={v}
          className={`absolute inset-y-0 w-px ${v === strong ? "bg-muted-foreground/60" : "bg-border"}`}
          style={{ left: at(v, a, b) }}
        />
      ))}
    </>
  );
}

function Whisker({ rate, a, b }: { rate: NonNullable<Rate>; a: number; b: number }) {
  const lo = Math.max(a, rate.lo);
  const hi = Math.min(b, rate.hi);
  return (
    <span
      className="absolute top-1/2 h-2 -translate-y-1/2 border-x border-foreground/70"
      style={{ left: at(lo, a, b), width: `calc(${at(hi, a, b)} - ${at(lo, a, b)})` }}
    >
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-foreground/70" />
    </span>
  );
}

// A row's name; long names (bots with versions) wrap rather than being cut.
// dot: the line's colour, left out for rows that aren't lines (turn order).
function RowLabel({ row, dot = true }: { row: Pick<Row, "label" | "sub" | "color">; dot?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {dot && <span className="size-2.5 flex-none rounded-full" style={{ background: row.color }} />}
      <span className="flex min-w-0 flex-col leading-tight [overflow-wrap:anywhere]">
        <span className="text-small font-medium">{row.label}</span>
        {row.sub && <span className="text-tiny text-muted-foreground">{row.sub}</span>}
      </span>
    </span>
  );
}

// ---------- DeltaTable ----------

// Rows only need a label and a colour: turn order and seats use it too.
type Labelled = Pick<Row, "label" | "sub" | "color">;
export type Metric<R extends Labelled = Row> = { title: string; get: (row: R) => Cell };

export function DeltaTable<R extends Labelled = Row>({
  rows,
  metrics,
  reference = 0.25,
  focusable = true,
}: {
  rows: R[];
  metrics: Metric<R>[];
  reference?: number;
  focusable?: boolean; // false: rows aren't lines of the page (turn order), so no highlighting
}) {
  const tip = useTooltip();
  const dim = useDim();
  // one symmetric domain around the reference, shared by every metric: side by
  // side, a point of difference has to look the same size in each column
  const far = Math.max(
    0.02,
    ...metrics.flatMap((m) =>
      rows.map((r) => {
        const x = m.get(r).rate;
        return x ? Math.max(Math.abs(x.hi - reference), Math.abs(x.lo - reference)) : 0;
      }),
    ),
  );
  const step = niceStep(far, 2);
  const span = Math.ceil(far / step) * step;
  const domains = metrics.map(() => [reference - span, reference + span] as const);
  const cols = `minmax(8rem, 11rem) ${metrics.map(() => "minmax(0, 1fr) 6.5rem").join(" ")}`;

  return (
    <div className="chart grid items-center gap-x-4 gap-y-1.5" style={{ gridTemplateColumns: cols }}>
      <span />
      {metrics.map((m) => (
        <span key={m.title} className="col-span-2 text-label font-medium text-muted-foreground">
          {m.title}
        </span>
      ))}

      {rows.map((row, i) => (
        <div key={row.label} className="contents">
          <span style={{ opacity: focusable ? dim(i) : 1 }}>
            <RowLabel row={row} dot={focusable} />
          </span>
          {metrics.map((m, k) => {
            const { rate, detail } = m.get(row);
            const [a, b] = domains[k];
            const show = (e: PointerEvent | FocusEvent) =>
              tip.show(
                e,
                <>
                  <div className="tip__title">
                    {row.label} · {m.title.toLowerCase()}
                  </div>
                  <TipRow color={row.color} value={pc(rate?.p)} label={rate ? pts(rate.p - reference) : ""} />
                  {rate && (
                    <div className="tip__note">
                      95% interval {pc(rate.lo)} – {pc(rate.hi)}
                    </div>
                  )}
                  <div className="tip__note">{detail}</div>
                </>,
              );
            return (
              <Fragment key={m.title}>
                <span
                  className="relative h-8 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ opacity: focusable ? dim(i) : 1 }}
                  tabIndex={0}
                  onPointerMove={show}
                  onFocus={show}
                  onPointerLeave={tip.hide}
                  onBlur={tip.hide}
                >
                  <Grid a={a} b={b} values={ticks(a, b)} strong={reference} />
                  {rate && (
                    <>
                      <span
                        className="absolute top-1/2 h-3.5 -translate-y-1/2"
                        style={{
                          left: at(Math.min(rate.p, reference), a, b),
                          width: `calc(${at(Math.max(rate.p, reference), a, b)} - ${at(Math.min(rate.p, reference), a, b)})`,
                          background: row.color,
                          borderRadius: rate.p >= reference ? "0 4px 4px 0" : "4px 0 0 4px",
                        }}
                      />
                      <Whisker rate={rate} a={a} b={b} />
                    </>
                  )}
                </span>
                <span className="flex flex-col items-end leading-tight" style={{ opacity: focusable ? dim(i) : 1 }}>
                  <span className="text-small font-semibold tabular-nums">{pc(rate?.p)}</span>
                  <span className="text-tiny text-muted-foreground tabular-nums">
                    {rate ? pts(rate.p - reference) : ""}
                  </span>
                </span>
              </Fragment>
            );
          })}
        </div>
      ))}

      <span />
      {domains.map(([a, b], k) => (
        <Fragment key={k}>
          <Axis a={a} b={b} values={ticks(a, b)} strong={reference} />
          <span />
        </Fragment>
      ))}
      {tip.node}
    </div>
  );
}

// ---------- Dumbbell ----------

export function Dumbbell({
  rows,
  get,
  baselineLabel,
  rateLabel,
}: {
  rows: Row[];
  get: (row: Row) => { rate: Rate; baseline: number | null; detail: string };
  baselineLabel: string;
  rateLabel: string;
}) {
  const tip = useTooltip();
  const dim = useDim();
  const all = rows.flatMap((r) => {
    const { rate, baseline } = get(r);
    return [...(rate ? [rate.lo, rate.hi] : []), ...(baseline != null ? [baseline] : [])];
  });
  if (!all.length) return <p className="text-small text-muted-foreground">Nothing to show yet.</p>;
  const step = niceStep(Math.max(...all) - Math.min(...all) || 0.05, 4);
  const a = Math.max(0, Math.floor(Math.min(...all) / step) * step);
  const b = Math.min(1, Math.ceil(Math.max(...all) / step) * step);

  return (
    <div className="chart flex flex-col gap-3">
      <div className="flex items-center gap-4 text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-foreground/60" /> {baselineLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-foreground/80" /> {rateLabel}
        </span>
      </div>
      <div className="grid grid-cols-[minmax(8rem,11rem)_minmax(0,1fr)_6.5rem] items-center gap-x-4 gap-y-1.5">
        {rows.map((row, i) => {
          const { rate, baseline, detail } = get(row);
          const show = (e: PointerEvent | FocusEvent) =>
            tip.show(
              e,
              <>
                <div className="tip__title">{row.label}</div>
                <TipRow color={row.color} value={pc(rate?.p)} label={rateLabel.toLowerCase()} />
                <TipRow value={pc(baseline)} label={baselineLabel.toLowerCase()} />
                <div className="tip__note">{detail}</div>
              </>,
            );
          return (
            <div key={row.label} className="contents">
              <span style={{ opacity: dim(i) }}>
                <RowLabel row={row} />
              </span>
              <span
                className="relative h-8 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{ opacity: dim(i) }}
                tabIndex={0}
                onPointerMove={show}
                onFocus={show}
                onPointerLeave={tip.hide}
                onBlur={tip.hide}
              >
                <Grid a={a} b={b} values={ticks(a, b)} />
                {rate && baseline != null && (
                  <span
                    className="absolute top-1/2 h-0.5 -translate-y-1/2"
                    style={{
                      left: at(Math.min(rate.p, baseline), a, b),
                      width: `calc(${at(Math.max(rate.p, baseline), a, b)} - ${at(Math.min(rate.p, baseline), a, b)})`,
                      background: row.color,
                    }}
                  />
                )}
                {rate && <Whisker rate={rate} a={a} b={b} />}
                {baseline != null && (
                  <span
                    className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-foreground/60 bg-card"
                    style={{ left: at(baseline, a, b) }}
                  />
                )}
                {rate && (
                  <span
                    className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full ring-2 ring-card"
                    style={{ left: at(rate.p, a, b), background: row.color }}
                  />
                )}
              </span>
              <span className="flex flex-col items-end leading-tight" style={{ opacity: dim(i) }}>
                <span className="text-small font-semibold tabular-nums">{pc(rate?.p)}</span>
                <span className="text-tiny text-muted-foreground tabular-nums">
                  {rate && baseline != null ? pts(rate.p - baseline) : ""}
                </span>
              </span>
            </div>
          );
        })}
        <span />
        <Axis a={a} b={b} values={ticks(a, b)} />
        <span />
      </div>
      {tip.node}
    </div>
  );
}

// ---------- MeterList ----------

export function MeterList({ rows, get }: { rows: Row[]; get: (row: Row) => Cell }) {
  const tip = useTooltip();
  const dim = useDim();
  return (
    <div className="chart grid grid-cols-[minmax(8rem,11rem)_minmax(0,1fr)_6.5rem] items-center gap-x-4 gap-y-2.5">
      {rows.map((row, i) => {
        const { rate, detail, note } = get(row);
        const show = (e: PointerEvent | FocusEvent) =>
          tip.show(
            e,
            <>
              <div className="tip__title">{row.label}</div>
              <TipRow color={row.color} value={pc(rate?.p)} label={detail} />
              {note && <div className="tip__note">{note}</div>}
              {rate && (
                <div className="tip__note">
                  95% interval {pc(rate.lo)} – {pc(rate.hi)}
                </div>
              )}
            </>,
          );
        return (
          <div key={row.label} className="contents">
            <span style={{ opacity: dim(i) }}>
              <RowLabel row={row} />
            </span>
            <span
              className="relative h-2.5 rounded-full bg-muted outline-none"
              style={{ opacity: dim(i) }}
              tabIndex={0}
              onPointerMove={show}
              onFocus={show}
              onPointerLeave={tip.hide}
              onBlur={tip.hide}
            >
              {rate && (
                <>
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: at(rate.p, 0, 1), background: row.color }}
                  />
                  <Whisker rate={rate} a={0} b={1} />
                </>
              )}
            </span>
            <span className="flex flex-col items-end leading-tight" style={{ opacity: dim(i) }}>
              <span className="text-small font-semibold tabular-nums">{pc(rate?.p)}</span>
              <span className="truncate text-tiny text-muted-foreground">{detail}</span>
            </span>
          </div>
        );
      })}
      {tip.node}
    </div>
  );
}
