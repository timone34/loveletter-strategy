import { createContext, useContext } from "react";
import { GAME_CARDS } from "@/components/cardData";
import { count } from "@/sims/format";
import type { Line } from "@/sims/types";

// Shared by the dashboard's charts and views.

// One line of the page (a player, bot or seat), with its colour and label.
export type Row = { label: string; sub?: string; color: string; line: Line };

// Which line (player, bot or seat) is highlighted across the dashboard: set by
// hovering a row in the sidebar's standings, read by every chart, which then
// fades the other lines. null = nothing highlighted.

export const FocusContext = createContext<number | null>(null);

// The opacity for line i: full when nothing or line i is highlighted.
export function useDim() {
  const focus = useContext(FocusContext);
  return (i: number) => (focus == null || focus === i ? 1 : 0.22);
}

// A rate from counts, with its 95% Wilson interval: the same interval the
// server uses for every rate (stats/tally.py), for rates the dashboard works
// out itself (the card choices). null when there's nothing to count.
export function wilson(k: number, n: number) {
  if (n <= 0) return null;
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { p, lo: mid - half, hi: mid + half };
}

// "+4.2 pts" / "−1.0 pts" for a difference of two rates (0-1)
// (a difference that rounds to zero is "±0.0 pts", never "−0.0 pts")
export function pts(d: number, digits = 1): string {
  const v = Math.abs(d * 100).toFixed(digits);
  if (Number(v) === 0) return `±${v} pts`;
  return `${d > 0 ? "+" : "−"}${v} pts`;
}

// "29.2%" from 0.292
export const pc = (x: number | null | undefined, digits = 1) => (x == null ? "–" : `${(x * 100).toFixed(digits)}%`);

// "1,234 of 5,000 games"
export const ofN = (k: number, n: number, what: string) => `${count(k)} of ${count(n)} ${what}`;

// The eight cards, in value order
export const CARD_NAMES = GAME_CARDS.map((c) => c.name);
