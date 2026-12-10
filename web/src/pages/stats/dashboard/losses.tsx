import { Hint } from "@/components/Hint";
import { useState, type PointerEvent, type FocusEvent } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { count } from "@/sims/format";
import { CAUSE_LABELS } from "@/sims/causes";
import type { Cause } from "@/sims/types";
import { useTooltip } from "../charts/hooks";
import { TipRow } from "../charts/TipRow";
import { Legend } from "./parts";
import { pc, useDim, type Row } from "./shared";

// How each line lost its rounds: one bar per line, split by cause.
//
// The causes are grouped by whose card did it, and coloured by group: the
// showdown (nobody's card: a higher card won at the end) is the neutral grey
// first; opponents' cards are slates; the player's own cards are ochres, so
// self-inflicted losses stand out. None of these hues is a player's colour
// (blue, orange, green, magenta), so a segment is never mistaken for a player. Validated with the dataviz palette checks
// (adjacent pairs, colour-blind and normal vision) in light and dark; the
// palest steps are below 3:1 contrast, so every segment big enough carries
// its figure, the tooltip has the counts, and "All numbers" has the table.
//
// "Share of losses" makes every bar 100% of the rounds lost (compare the
// profiles); "Share of rounds" makes every bar 100% of the rounds played, with
// the rounds won as a pale dashed segment at the end, so the causes show how
// often they cost a round overall.

const PARTS: { key: Cause; color: string; ink: string; group: string }[] = [
  { key: "showdown", color: "var(--cause-showdown)", ink: "var(--cause-showdown-ink)", group: "Nobody" },
  { key: "guard", color: "var(--cause-opp-1)", ink: "var(--cause-opp-1-ink)", group: "Opponents' cards" },
  { key: "baron", color: "var(--cause-opp-2)", ink: "var(--cause-opp-2-ink)", group: "Opponents' cards" },
  { key: "prince", color: "var(--cause-opp-3)", ink: "var(--cause-opp-3-ink)", group: "Opponents' cards" },
  { key: "ownBaron", color: "var(--cause-own-1)", ink: "var(--cause-own-1-ink)", group: "Own cards" },
  { key: "ownPrince", color: "var(--cause-own-2)", ink: "var(--cause-own-2-ink)", group: "Own cards" },
  { key: "princess", color: "var(--cause-own-3)", ink: "var(--cause-own-3-ink)", group: "Own cards" },
];

export function LossBars({ rows }: { rows: Row[] }) {
  const tip = useTooltip();
  const dim = useDim();
  const [mode, setMode] = useState<"losses" | "rounds">("losses");

  return (
    <div className="chart flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Legend items={PARTS.map((p) => ({ label: CAUSE_LABELS[p.key].label, color: p.color, group: p.group }))} />
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={mode}
          onValueChange={(v) => v && setMode(v as "losses" | "rounds")}
        >
          <ToggleGroupItem value="losses">Share of losses</ToggleGroupItem>
          <ToggleGroupItem value="rounds">Share of rounds</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="grid grid-cols-[minmax(8rem,11rem)_minmax(0,1fr)_6.5rem] items-center gap-x-4 gap-y-2">
        {rows.map((row, i) => {
          const lost = row.line.rounds - row.line.roundWins;
          const whole = mode === "losses" ? lost : row.line.rounds;
          return (
            <div key={row.label} className="contents">
              <span className="flex min-w-0 items-center gap-2" style={{ opacity: dim(i) }}>
                <span className="size-2.5 flex-none rounded-full" style={{ background: row.color }} />
                <span className="text-small leading-tight font-medium [overflow-wrap:anywhere]">{row.label}</span>
              </span>
              <span className="flex h-7 gap-0.5" style={{ opacity: dim(i) }}>
                {whole > 0 &&
                  PARTS.map((p) => {
                    const n = row.line.losses[p.key];
                    if (!n) return null;
                    const share = n / whole;
                    const show = (e: PointerEvent | FocusEvent) =>
                      tip.show(
                        e,
                        <>
                          <div className="tip__title">
                            {row.label}: {CAUSE_LABELS[p.key].label}
                          </div>
                          <TipRow color={p.color} value={pc(n / lost)} label="of rounds lost" />
                          <TipRow value={pc(n / row.line.rounds)} label="of all rounds" />
                          <div className="tip__note">
                            {count(n)} rounds · {CAUSE_LABELS[p.key].note}
                          </div>
                        </>,
                      );
                    return (
                      <span
                        key={p.key}
                        tabIndex={0}
                        className="flex min-w-0 items-center justify-center overflow-hidden text-tiny font-semibold outline-none first:rounded-l-[4px] last:rounded-r-[4px] focus-visible:relative focus-visible:z-1 focus-visible:ring-2 focus-visible:ring-ring"
                        style={{ width: `${share * 100}%`, background: p.color, color: p.ink }}
                        onPointerMove={show}
                        onFocus={show}
                        onPointerLeave={tip.hide}
                        onBlur={tip.hide}
                      >
                        {share >= 0.07 ? pc(share, 0) : ""}
                      </span>
                    );
                  })}
                {mode === "rounds" && row.line.roundWins > 0 && (
                  <Hint text={`${count(row.line.roundWins)} rounds won`}>
                    <span
                      className="flex min-w-0 items-center justify-center overflow-hidden rounded-r-[4px] border border-dashed border-border text-tiny font-medium text-muted-foreground"
                      style={{ width: `${(row.line.roundWins / row.line.rounds) * 100}%` }}
                    >
                      won {pc(row.line.roundWins / row.line.rounds, 0)}
                    </span>
                  </Hint>
                )}
              </span>
              <span className="flex flex-col items-end leading-tight" style={{ opacity: dim(i) }}>
                <span className="text-small font-semibold tabular-nums">{pc(lost / row.line.rounds)}</span>
                <span className="text-tiny text-muted-foreground">of rounds lost</span>
              </span>
            </div>
          );
        })}
      </div>
      {tip.node}
    </div>
  );
}
