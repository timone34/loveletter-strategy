import { useState, type PointerEvent } from "react";
import { GAME_CARDS } from "@/components/cardData";
import { useTooltip, useWidth } from "../charts/hooks";
import { niceStep } from "../charts/scale";
import { TipRow } from "../charts/TipRow";
import { pc, useDim } from "./shared";

// A rate for each card, from Guard (1) to Princess (8): one line per line of
// the page. The cards are in value order, so the shape of the line is the
// story (the Baron wins more the higher the card kept beside it). Points with
// fewer than MIN_N samples are left out: too noisy to draw.
// Hover a card for every line's value there.

export type CardPoint = { p: number; n: number; detail: string } | null;
export type CardSeries = { label: string; color: string; points: Record<string, CardPoint> };

const CARDS = GAME_CARDS;
const MIN_N = 20;
const HEIGHT = 240;
const M = { top: 12, right: 92, bottom: 30, left: 40 };

export function CardLines({
  series,
  reference,
  referenceLabel,
  focusable = true,
}: {
  series: CardSeries[];
  reference?: number;
  referenceLabel?: string;
  focusable?: boolean;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const tip = useTooltip();
  const dim = useDim();
  const [hover, setHover] = useState<number | null>(null);

  const usable = (pt: CardPoint) => pt != null && pt.n >= MIN_N;
  const ys = series.flatMap((s) =>
    CARDS.map((c) => s.points[c.name])
      .filter(usable)
      .map((pt) => pt!.p),
  );
  if (reference != null) ys.push(reference);
  const step = niceStep(Math.max(...ys) - Math.min(...ys) || 0.1, 4);
  const lo = Math.max(0, Math.floor(Math.min(...ys) / step) * step);
  const hi = Math.min(1, Math.ceil(Math.max(...ys) / step) * step);
  const yTicks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) yTicks.push(+v.toFixed(6));

  const w = Math.max(0, width - M.left - M.right);
  const h = HEIGHT - M.top - M.bottom;
  const x = (i: number) => M.left + (CARDS.length > 1 ? (i / (CARDS.length - 1)) * w : 0);
  const y = (v: number) => M.top + h - ((v - lo) / (hi - lo || 1)) * h;

  // end labels: each line's last usable point, nudged apart so they don't overlap
  const ends = series
    .map((s, si) => {
      const last = [...CARDS].reverse().find((c) => usable(s.points[c.name]));
      return last ? { si, label: s.label, color: s.color, y: y(s.points[last.name]!.p) } : null;
    })
    .filter((e): e is NonNullable<typeof e> => e != null)
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 14);

  const showAt = (i: number, e: PointerEvent) => {
    setHover(i);
    const card = CARDS[i];
    tip.show(
      e,
      <>
        <div className="tip__title">
          {card.name} ({card.value})
        </div>
        {series.map((s) => {
          const pt = s.points[card.name];
          return (
            <TipRow
              key={s.label}
              color={s.color}
              value={pt ? pc(pt.p) : "–"}
              label={pt ? `${s.label} · ${pt.detail}` : `${s.label} · none`}
            />
          );
        })}
      </>,
    );
  };

  return (
    <div ref={ref} className="chart">
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label="A rate for each card, by card value">
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={y(v)} y2={y(v)} stroke="var(--secondary)" strokeWidth={1} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-tiny">
                {pc(v, 0)}
              </text>
            </g>
          ))}
          {reference != null && (
            <g>
              <line
                x1={M.left}
                x2={M.left + w}
                y1={y(reference)}
                y2={y(reference)}
                stroke="var(--text-muted)"
                strokeWidth={1.5}
              />
              {referenceLabel && (
                <text x={M.left + 4} y={y(reference) - 5} className="fill-muted-foreground text-tiny">
                  {referenceLabel}
                </text>
              )}
            </g>
          )}
          {hover != null && (
            <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + h} stroke="var(--text-muted)" strokeWidth={1} />
          )}
          {CARDS.map((c, i) => (
            <text
              key={c.name}
              x={x(i)}
              y={HEIGHT - 8}
              textAnchor="middle"
              className={`text-tiny ${hover === i ? "fill-foreground font-semibold" : "fill-muted-foreground"}`}
            >
              {c.name}
            </text>
          ))}

          {series.map((s, si) => {
            // break the line where a point is missing
            const segs: string[][] = [[]];
            CARDS.forEach((c, i) => {
              const pt = s.points[c.name];
              if (usable(pt)) segs[segs.length - 1].push(`${x(i)},${y(pt!.p)}`);
              else if (segs[segs.length - 1].length) segs.push([]);
            });
            return (
              <g key={s.label} opacity={focusable ? dim(si) : 1}>
                {segs
                  .filter((sg) => sg.length > 1)
                  .map((sg, k) => (
                    <polyline
                      key={k}
                      points={sg.join(" ")}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                  ))}
                {CARDS.map((c, i) => {
                  const pt = s.points[c.name];
                  return usable(pt) ? (
                    <circle
                      key={c.name}
                      cx={x(i)}
                      cy={y(pt!.p)}
                      r={hover === i ? 5 : 3.5}
                      fill={s.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                  ) : null;
                })}
              </g>
            );
          })}

          {ends.map((e) => (
            <text
              key={e.label}
              x={M.left + w + 10}
              y={e.y}
              dy="0.32em"
              className="fill-foreground text-label"
              opacity={focusable ? dim(e.si) : 1}
            >
              {e.label}
            </text>
          ))}

          {/* hit areas: one column per card */}
          {CARDS.map((c, i) => (
            <rect
              key={c.name}
              x={x(i) - w / (CARDS.length - 1) / 2}
              y={M.top}
              width={w / (CARDS.length - 1)}
              height={h}
              fill="transparent"
              onPointerMove={(e) => showAt(i, e)}
              onPointerLeave={() => {
                setHover(null);
                tip.hide();
              }}
            />
          ))}
        </svg>
      )}
      {tip.node}
    </div>
  );
}
