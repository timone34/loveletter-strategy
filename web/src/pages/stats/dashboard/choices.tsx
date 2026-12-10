import { useState, type PointerEvent, type FocusEvent } from "react";
import { GAME_CARDS } from "@/components/cardData";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { count } from "@/sims/format";
import { useTooltip } from "../charts/hooks";
import { TipRow } from "../charts/TipRow";
import { pc, pts, wilson, type Row } from "./shared";

// The card choices of one line, as a list of decisions: one row per pair of
// different cards held, the lower card always first (Guard + Priest, never
// Priest + Guard), with
//   - the split: how often each card of the pair was played (lower card left),
//   - the round win rate after each choice (with its 95% interval),
//   - the win gap: how much more often the round was won after the better
//     choice. The bar points at that card (left = the lower card, right = the
//     higher one). Slate when the bot mostly plays that better card, ochre when
//     it mostly plays the worse one, grey when the intervals overlap (not a
//     clear gap) or one side is too rare to compare.
// Read it as "what did it do, and what came of it". Sorted by the biggest win
// gap by default: these bots split most pairs close to 50/50, so the gap is
// where the story is; "Most one-sided" and "Most held" sort by the split and
// by how often the pair came up. It isn't a controlled test:
// a bot picks a card for a reason (a Guard when it knows the target's card), so
// part of a gap is that reason, not the card. Pairs of the same card are left
// out (no choice), and so are pairs held fewer than MIN_N times. Pairs where
// the same card is played (nearly) every time, by a rule (the Countess with a
// King or Prince) or by the bot's own rule (never the Princess), aren't choices
// either: they're listed in one line under the table.

const CARDS = GAME_CARDS.map((c) => c.name);
const VALUE = Object.fromEntries(GAME_CARDS.map((c) => [c.name, c.value]));
const MIN_N = 30; // per choice, for a win rate worth comparing
const ALWAYS = 0.98; // a pair where one card is played this often isn't a choice

type Pair = {
  a: string;
  b: string;
  na: number;
  wa: number;
  nb: number;
  wb: number;
};

function pairsOf(row: Row): Pair[] {
  const byPair = new Map<string, Pair>();
  for (const c of row.line.choices) {
    if (c.a === c.b) continue;
    const [a, b] = CARDS.indexOf(c.a) <= CARDS.indexOf(c.b) ? [c.a, c.b] : [c.b, c.a];
    const key = `${a}|${b}`;
    const p = byPair.get(key) ?? { a, b, na: 0, wa: 0, nb: 0, wb: 0 };
    if (c.played === a) {
      p.na += c.n;
      p.wa += c.wins;
    } else {
      p.nb += c.n;
      p.wb += c.wins;
    }
    byPair.set(key, p);
  }
  return [...byPair.values()];
}

// won after the lower card minus won after the higher one; null when one side is too rare
function winGap(p: Pair): number | null {
  if (p.na < MIN_N || p.nb < MIN_N) return null;
  return p.wa / p.na - p.wb / p.nb;
}

// which choice won clearly more often: "a", "b", or null (too few, or intervals overlap)
function clearer(p: Pair): "a" | "b" | null {
  if (p.na < MIN_N || p.nb < MIN_N) return null;
  const ra = wilson(p.wa, p.na)!;
  const rb = wilson(p.wb, p.nb)!;
  if (ra.lo > rb.hi) return "a";
  if (rb.lo > ra.hi) return "b";
  return null;
}

export function PairChoices({ rows }: { rows: Row[] }) {
  const tip = useTooltip();
  const [picked, setPicked] = useState(0);
  const [sort, setSort] = useState<Sort>("gap");
  const row = rows[Math.min(picked, rows.length - 1)];
  if (!row) return null;

  const held = pairsOf(row).filter((p) => p.na + p.nb >= MIN_N);
  const share = (p: Pair) => p.na / (p.na + p.nb);
  const isAlways = (p: Pair) => share(p) >= ALWAYS || share(p) <= 1 - ALWAYS;
  const pairs = held.filter((p) => !isAlways(p));
  const always = held.filter(isAlways).sort((x, y) => y.na + y.nb - (x.na + x.nb));
  const by: Record<Sort, (p: Pair) => number> = {
    gap: (p) => Math.abs(winGap(p) ?? -1),
    split: (p) => Math.max(share(p), 1 - share(p)),
    held: (p) => p.na + p.nb,
  };
  pairs.sort((x, y) => by[sort](y) - by[sort](x));
  const maxGap = Math.max(0.01, ...pairs.map((p) => Math.abs(winGap(p) ?? 0)));
  const clear = pairs.filter((p) => clearer(p));
  const followed = clear.filter((p) => {
    const c = clearer(p);
    return (c === "a" ? p.na : p.nb) > (c === "a" ? p.nb : p.na);
  });

  return (
    <div className="chart flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={String(Math.min(picked, rows.length - 1))}
          onValueChange={(v) => v && setPicked(Number(v))}
        >
          {rows.map((r, i) => (
            <ToggleGroupItem key={r.label} value={String(i)} className="gap-1.5">
              <span className="size-2 rounded-full" style={{ background: r.color }} />
              {r.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-3">
          <span className="text-label text-muted-foreground">
            Mostly plays the clearly better card in <strong className="text-foreground">{followed.length}</strong> of{" "}
            {clear.length} pairs with a clear gap
          </span>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={sort}
            onValueChange={(v) => v && setSort(v as Sort)}
          >
            <ToggleGroupItem value="gap">Biggest win gap</ToggleGroupItem>
            <ToggleGroupItem value="split">Most one-sided</ToggleGroupItem>
            <ToggleGroupItem value="held">Most held</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <div className="grid grid-cols-[12rem_minmax(0,1fr)_6.5rem_6.5rem_minmax(9rem,14rem)_4.5rem] items-center gap-x-4 gap-y-1">
        <span className="text-tiny text-muted-foreground">Holding (lower card first)</span>
        <span className="text-tiny text-muted-foreground">Played</span>
        <span className="text-right text-tiny text-muted-foreground">Won · lower</span>
        <span className="text-right text-tiny text-muted-foreground">Won · higher</span>
        <span className="text-center text-tiny text-muted-foreground">Win gap (points at the better card)</span>
        <span className="text-right text-tiny text-muted-foreground">Held</span>

        {pairs.map((p) => {
          const n = p.na + p.nb;
          const sa = p.na / n;
          const c = clearer(p);
          const ra = wilson(p.wa, p.na);
          const rb = wilson(p.wb, p.nb);
          const show = (e: PointerEvent | FocusEvent) =>
            tip.show(
              e,
              <>
                <div className="tip__title">
                  {row.label} holding {p.a} and {p.b}
                </div>
                <TipRow
                  color="var(--primary)"
                  value={pc(sa)}
                  label={`played ${p.a} · won ${ra ? pc(ra.p) : "–"} after (${count(p.wa)} of ${count(p.na)})`}
                />
                <TipRow
                  color="var(--accent)"
                  value={pc(1 - sa)}
                  label={`played ${p.b} · won ${rb ? pc(rb.p) : "–"} after (${count(p.wb)} of ${count(p.nb)})`}
                />
                <div className="tip__note">
                  95% intervals: {p.a} {interval(ra, p.na)} · {p.b} {interval(rb, p.nb)}
                </div>
                {ra && rb && p.na >= MIN_N && p.nb >= MIN_N && (
                  <div className="tip__note">
                    won {pts(Math.abs(ra.p - rb.p)).replace("+", "")} more often after {ra.p >= rb.p ? p.a : p.b} ·{" "}
                    {c ? "intervals apart: a clear gap" : "intervals overlap: not clear"}
                  </div>
                )}
              </>,
            );
          return (
            <div
              key={`${p.a}|${p.b}`}
              className="contents"
              onPointerMove={show}
              onPointerLeave={tip.hide}
              tabIndex={0}
              onFocus={show}
              onBlur={tip.hide}
            >
              <span className="flex items-center gap-1.5 text-small whitespace-nowrap">
                <CardChip name={p.a} />
                <span className="text-muted-foreground">+</span>
                <CardChip name={p.b} />
              </span>
              <span className="flex h-6 gap-0.5 text-tiny font-semibold">
                {p.na > 0 && (
                  <span
                    className="flex items-center overflow-hidden rounded-l-[4px] bg-primary px-2 text-primary-foreground last:rounded-r-[4px]"
                    style={{ width: `${sa * 100}%` }}
                  >
                    {sa >= 0.18 ? `${p.a} ${pc(sa, 0)}` : ""}
                  </span>
                )}
                {p.nb > 0 && (
                  <span
                    className="flex items-center justify-end overflow-hidden rounded-r-[4px] bg-accent px-2 text-accent-foreground first:rounded-l-[4px]"
                    style={{ width: `${(1 - sa) * 100}%` }}
                  >
                    {1 - sa >= 0.18 ? `${pc(1 - sa, 0)} ${p.b}` : ""}
                  </span>
                )}
              </span>
              <WonAfter rate={ra} n={p.na} best={c === "a"} />
              <WonAfter rate={rb} n={p.nb} best={c === "b"} />
              <GapBar gap={winGap(p)} max={maxGap} clear={c != null} followed={c === "a" ? sa > 0.5 : sa < 0.5} />
              <span className="text-right text-label text-muted-foreground tabular-nums">{count(n)}</span>
            </div>
          );
        })}
      </div>
      {always.length > 0 && (
        <p className="text-label text-muted-foreground">
          <span className="font-medium text-foreground">Always the same card:</span>{" "}
          {always
            .map((p) => {
              const [kept, played] = share(p) >= ALWAYS ? [p.b, p.a] : [p.a, p.b];
              return `${played} over ${kept} (${count(p.na + p.nb)})`;
            })
            .join(" · ")}
        </p>
      )}
      {tip.node}
    </div>
  );
}

type Sort = "gap" | "split" | "held";

// "43.8 – 49.3%" for the tooltip; "too few" under MIN_N
function interval(rate: ReturnType<typeof wilson>, n: number): string {
  if (!rate || n < MIN_N) return `too few (${n})`;
  return `${pc(rate.lo)} – ${pc(rate.hi)}`;
}

// A bar from the middle, pointing at the card that won more often: left = the
// lower card (gap > 0), right = the higher one. `followed`: the bot mostly
// plays that better card.
function GapBar({ gap, max, clear, followed }: { gap: number | null; max: number; clear: boolean; followed: boolean }) {
  if (gap == null) return <span className="text-center text-label text-muted-foreground">too rare</span>;
  const w = (Math.abs(gap) / max) * 50;
  const color = !clear ? "var(--seq-3)" : followed ? "var(--above-3)" : "var(--below-3)";
  const left = gap > 0;
  return (
    <span className="relative flex h-5 items-center">
      <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
      <span
        className="absolute h-3.5 rounded-[3px]"
        style={{ background: color, width: `${w}%`, left: left ? `${50 - w}%` : "50%" }}
      />
      {/* the figure sits in the other half, so it never covers the bar */}
      <span
        className={`absolute text-tiny font-semibold whitespace-nowrap tabular-nums ${clear ? "" : "text-muted-foreground"}`}
        style={left ? { left: "calc(50% + 6px)" } : { right: "calc(50% + 6px)" }}
      >
        {pts(Math.abs(gap)).replace("+", "")}
      </span>
    </span>
  );
}

function CardChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex size-4 items-center justify-center rounded-sm bg-accent text-tiny font-semibold">
        {VALUE[name]}
      </span>
      {name}
    </span>
  );
}

function WonAfter({ rate, n, best }: { rate: ReturnType<typeof wilson>; n: number; best: boolean }) {
  if (!rate || n === 0) return <span className="text-right text-label text-muted-foreground">never</span>;
  const thin = n < MIN_N;
  return (
    <span
      className={`text-right text-small tabular-nums ${best ? "font-semibold text-link" : thin ? "text-muted-foreground" : ""}`}
    >
      {best && "▲ "}
      {pc(rate.p)}
    </span>
  );
}
