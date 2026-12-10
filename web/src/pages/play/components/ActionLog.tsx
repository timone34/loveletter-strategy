import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/Hint";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isLogged, type FeedEntry } from "../useGame";
import type { TableView } from "../types";
import { seatColor } from "../seatColor";

type Props = {
  feed: FeedEntry[];
  viewing: number | null; // index into feed being looked at; null = live
  table: TableView | null; // the table on screen (live or the one being looked at)
  onSelect: (index: number | null) => void;
  className?: string;
};

// a line you can click; the one on the table is marked with a bar on its left
const ROW =
  "w-full rounded-sm px-1.5 text-left outline-none hover:bg-accent/45 focus-visible:bg-accent/45 aria-[current=true]:bg-accent aria-[current=true]:shadow-[inset_3px_0_0_var(--primary)]";

// The action log: one line per turn, grouped by round. Click a line (or use
// the arrow keys, see Play.tsx) to see the table as it was right after it.
export function ActionLog({ feed, viewing, table, onSelect, className }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  // follow the newest line while live; keep the selected line in view while browsing
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (viewing === null) el.scrollTop = el.scrollHeight;
    else el.querySelector<HTMLElement>("[aria-current=true]")?.scrollIntoView({ block: "nearest" });
  }, [feed.length, viewing]);

  const you = table?.youSeat ?? null;
  const name = (seat: number) => (seat === you ? "You" : (table?.players[seat]?.name ?? `Seat ${seat + 1}`));

  return (
    <aside
      className={cn(
        "flex min-h-0 min-w-0 flex-col rounded-xl border border-(--secondary) bg-(--surface)/82 px-4.5 pt-4.5 pb-3",
        className,
      )}
      aria-label="Action log"
    >
      <div className="flex items-center justify-between gap-4 pb-3">
        <h2 className="text-body leading-tight font-semibold tracking-[-0.03em]">Action log</h2>
        {viewing === null ? (
          <span className="inline-flex items-center gap-1.5 text-tiny font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <span className="size-[0.45rem] animate-blink rounded-full bg-(--series-3) motion-reduce:animate-none" />
            Live
          </span>
        ) : (
          <Hint text="Back to the live game (End)">
            <button
              type="button"
              className="rounded-full bg-primary px-2.5 py-0.5 text-tiny font-semibold text-primary-foreground"
              onClick={() => onSelect(null)}
            >
              Back to live
            </button>
          </Hint>
        )}
      </div>

      {/* who's who; struck through = rejected this round (on the table on screen) */}
      {table && (
        <ul className="flex flex-wrap gap-x-3.5 gap-y-1 border-b border-(--secondary) pb-3 text-label">
          {table.players.map((p) => (
            <li
              key={p.seat}
              className={`inline-flex items-center gap-1.5 transition-opacity duration-(--motion-base) ${p.rejected ? "line-through opacity-45" : ""}`}
            >
              <span className="size-[0.55rem] flex-none rounded-full" style={{ background: seatColor(p.seat) }} />
              {p.seat === you && p.name !== "You" ? `${p.name} (you)` : p.name}
            </li>
          ))}
        </ul>
      )}

      <ScrollArea className="min-h-0 flex-1" viewportRef={scroller}>
        <ol className="py-1.5 pr-2.5">
          {feed.length === 0 && (
            <li className="py-3 text-label text-muted-foreground">The log fills in as the game is played.</li>
          )}
          {feed.map((entry, i) => {
            if (!isLogged(entry)) return null;
            const e = entry.event;

            if (e.type === "round_start") {
              return (
                <li key={entry.seq}>
                  <button
                    type="button"
                    className={`${ROW} mt-2.5 py-1 text-tiny font-bold tracking-[0.1em] text-muted-foreground uppercase`}
                    onClick={() => onSelect(i)}
                    aria-current={viewing === i}
                  >
                    Round {e.number}
                  </button>
                </li>
              );
            }

            const seat = e.type === "turn_end" || e.type === "turn_skipped" ? e.seat : null;
            const rejected = e.type === "turn_end" ? e.rejected : [];
            const result = e.type === "round_end" || e.type === "game_end" || e.type === "showdown";

            return (
              <li key={entry.seq}>
                {/* two rows: [dot] [LLN, "Bob out"] / [  ] [the sentence] */}
                <button
                  type="button"
                  className={`${ROW} grid grid-cols-[0.55rem_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 py-1.5 text-label leading-[1.45] ${
                    e.type === "turn_skipped" ? "text-muted-foreground" : ""
                  } ${result ? "font-semibold" : ""}`}
                  onClick={() => onSelect(i)}
                  aria-current={viewing === i}
                >
                  <span
                    className="size-[0.55rem] rounded-full"
                    style={seat !== null ? { background: seatColor(seat) } : undefined}
                  />
                  <span className="flex min-h-4 items-center gap-1.5 empty:hidden">
                    {"lln" in e && e.lln && <code className="font-mono text-tiny text-(--primary)">{e.lln}</code>}
                    {rejected.map((r) => (
                      // "Bob out", outlined in Bob's colour
                      <span
                        key={r}
                        className="inline-block rounded-full border-[1.5px] px-1.5 text-tiny font-bold whitespace-nowrap text-(--neg)"
                        style={{ borderColor: seatColor(r) }}
                      >
                        {name(r)} out
                      </span>
                    ))}
                  </span>
                  <span className="col-start-2 min-w-0">{entry.caption}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </ScrollArea>

      <p className="border-t border-(--secondary) pt-2 text-tiny text-muted-foreground">
        ← → step through turns · End = live
      </p>
    </aside>
  );
}
