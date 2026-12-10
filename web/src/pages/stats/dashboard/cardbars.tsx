import type { FocusEvent, PointerEvent, ReactNode } from "react";
import { GAME_CARDS } from "@/components/cardData";
import { useTooltip } from "../charts/hooks";
import { niceStep } from "../charts/scale";
import { TipRow } from "../charts/TipRow";
import { CARD_NAMES, pc, useDim } from "./shared";

// A number per card, for each line: the eight cards in value order along the
// bottom, one bar per line in each card's column (in the line's colour, so the
// standings' highlight works here too). Bars, not lines: the cards are eight
// separate things, and a line between "Countess" and "Princess" means nothing.
// With one or two lines every bar carries its figure; with more, hover a column.
//
// `footer` adds rows of text under the card names, in the same columns (the
// Baron panel prints the win rate with each card there).

const VALUE = Object.fromEntries(GAME_CARDS.map((c) => [c.name, c.value]));
const HEIGHT = 170; // px, the plot
const LEFT = "9rem"; // the left column: y-axis labels, footer row labels

export type CardValue = { p: number; detail: string } | null; // null: too few to show
export type CardSeries = { label: string; color: string; values: Record<string, CardValue> };
export type FooterRow = { label: string; color?: string; cells: Record<string, ReactNode> };

export function CardBars({
  series,
  reference,
  referenceLabel,
  footer = [],
  what,
}: {
  series: CardSeries[];
  reference?: number;
  referenceLabel?: string;
  footer?: FooterRow[];
  what: string; // what the number is, for the tooltip: "rounds won when dealt it"
}) {
  const tip = useTooltip();
  const dim = useDim();
  const all = series.flatMap((s) => Object.values(s.values).flatMap((v) => (v ? [v.p] : [])));
  const peak = Math.max(...all, reference ?? 0, 0.01);
  const step = niceStep(peak, 4);
  const top = Math.ceil((peak * 1.08) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(+v.toFixed(6));
  const y = (v: number) => `${(v / top) * 100}%`;
  const labelled = series.length <= 2;

  const show = (card: string) => (e: PointerEvent | FocusEvent) =>
    tip.show(
      e,
      <>
        <div className="tip__title">
          {card}: {what}
        </div>
        {series.map((s) => (
          <TipRow
            key={s.label}
            color={s.color}
            value={pc(s.values[card]?.p)}
            label={s.values[card]?.detail ?? `${s.label}: too few`}
          />
        ))}
      </>,
    );

  return (
    <div className="chart flex flex-col gap-2">
      {/* plot: y-axis labels on the left, then the columns over the grid */}
      <div className="grid gap-x-3" style={{ gridTemplateColumns: `${LEFT} minmax(0, 1fr)` }}>
        <div className="relative text-tiny text-muted-foreground tabular-nums" style={{ height: HEIGHT }}>
          {/* tick labels too close to the reference's own label are left out */}
          {ticks
            .filter((v) => reference == null || (Math.abs(v - reference) / top) * HEIGHT > 16)
            .map((v) => (
              <span key={v} className="absolute right-0 translate-y-1/2" style={{ bottom: y(v) }}>
                {pc(v, 0)}
              </span>
            ))}
          {reference != null && (
            <span
              className="absolute right-0 translate-y-1/2 font-semibold whitespace-nowrap text-foreground"
              style={{ bottom: y(reference) }}
            >
              {referenceLabel ?? pc(reference, 0)}
            </span>
          )}
        </div>
        <div className="relative" style={{ height: HEIGHT }}>
          {ticks.map((v) => (
            <span key={v} className="absolute inset-x-0 h-px bg-border" style={{ bottom: y(v) }} />
          ))}
          <div className="absolute inset-0 grid grid-cols-8">
            {CARD_NAMES.map((card) => (
              <div
                key={card}
                className="flex h-full items-end justify-center gap-0.5 px-[12%] outline-none hover:bg-muted/40 focus-visible:bg-muted/40"
                tabIndex={0}
                onPointerMove={show(card)}
                onFocus={show(card)}
                onPointerLeave={tip.hide}
                onBlur={tip.hide}
              >
                {series.map((s, i) => {
                  const v = s.values[card];
                  return (
                    <span
                      key={s.label}
                      className="relative max-w-8 flex-1 rounded-t-[4px] transition-opacity duration-(--motion-fast)"
                      style={{ height: v ? y(v.p) : 0, background: s.color, opacity: dim(i) }}
                    >
                      {labelled && v && (
                        <span className="absolute inset-x-0 -top-4 text-center text-tiny text-foreground tabular-nums">
                          {pc(v.p, 0)}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
          {reference != null && (
            <span
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/60"
              style={{ bottom: y(reference) }}
            />
          )}
        </div>
      </div>

      {/* card names, then the footer rows, in the same columns */}
      <div className="grid items-center gap-x-3 gap-y-1" style={{ gridTemplateColumns: `${LEFT} minmax(0, 1fr)` }}>
        <span />
        <div className="grid grid-cols-8">
          {CARD_NAMES.map((card) => (
            <span key={card} className="flex flex-col items-center gap-0.5 text-label">
              <span className="inline-flex size-4 items-center justify-center rounded-sm bg-accent text-tiny font-semibold">
                {VALUE[card]}
              </span>
              <span className="truncate">{card}</span>
            </span>
          ))}
        </div>
        {footer.map((row, i) => (
          <div key={row.label} className="contents">
            <span className="flex min-w-0 items-center gap-2 text-label" style={{ opacity: row.color ? dim(i) : 1 }}>
              {row.color && <span className="size-2 flex-none rounded-full" style={{ background: row.color }} />}
              <span className="leading-tight [overflow-wrap:anywhere]">{row.label}</span>
            </span>
            <div
              className="grid grid-cols-8 border-t py-1 text-center text-small tabular-nums"
              style={{ opacity: row.color ? dim(i) : 1 }}
            >
              {CARD_NAMES.map((card) => (
                <span key={card}>{row.cells[card] ?? <span className="text-muted-foreground">–</span>}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      {tip.node}
    </div>
  );
}
