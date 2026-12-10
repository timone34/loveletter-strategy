import { createContext, useContext } from "react";

// Which line (player, bot or seat) is highlighted: the dashboard sets it when
// you hover or click a row of its standings, and every per-line chart reads it
// to fade the other lines. null = nothing highlighted. Pages that don't
// provide it (the classic Stats page) get null, so nothing is ever faded there.
export const FocusContext = createContext<number | null>(null);

// The opacity for line i: full when nothing or line i is highlighted.
export function useDim() {
  const focus = useContext(FocusContext);
  return (i: number) => (focus == null || focus === i ? 1 : 0.22);
}
