import { useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/Hint";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CARD_BY_ID, GAME_CARDS, type GameCardId } from "../../../components/cardData";
import type { TableView } from "../types";

type Props = {
  table: TableView | null;
  onClose: () => void;
  className?: string;
};

// The eight cards with what they do, and per card how many copies you
// haven't seen yet: still in the deck, burned, or in a hand you can't see.
// "Seen" = face up somewhere on the table you're looking at (discards,
// your own hand, every hand at a showdown or with "reveal hands" on).
// The counting is off until you switch it on (it gives away the likeliest
// Guard guess); the choice is remembered in this browser.
const COUNT_KEY = "loveletter.cheatCount";

export function CheatSheet({ table, onClose, className }: Props) {
  const [counting, setCounting] = useState(() => {
    try {
      return localStorage.getItem(COUNT_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggleCounting = () => {
    setCounting(!counting);
    try {
      localStorage.setItem(COUNT_KEY, counting ? "0" : "1");
    } catch {
      // not remembered; it still switches
    }
  };
  const seen = table && counting ? seenCounts(table) : null;

  return (
    <aside
      className={cn(
        "flex min-h-0 flex-col self-start overflow-y-auto rounded-xl border border-(--secondary) bg-(--surface)/82 px-4.5 py-4.5",
        className,
      )}
      aria-label="Cheat sheet"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-body font-semibold tracking-[-0.03em]">Cards</h2>
        <Hint text="Close (C)">
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close the cheat sheet (C)">
            <X />
          </Button>
        </Hint>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-(--secondary) pt-1.5 pb-2 text-tiny tracking-[0.06em] text-muted-foreground uppercase">
        <Hint text="Count the copies you haven't seen: in the deck, burned, or in a hand you can't see">
          <label className="inline-flex cursor-pointer items-center gap-2 hover:text-foreground">
            <Switch size="sm" checked={counting} onCheckedChange={toggleCounting} />
            Count unseen
          </label>
        </Hint>
        <span>{counting ? "Unseen / total" : "In the deck"}</span>
      </div>

      <ol className="flex flex-col">
        {[...GAME_CARDS].reverse().map((card) => {
          const unseen = card.copies - (seen?.[card.id as GameCardId] ?? 0);
          return (
            <li
              key={card.id}
              // every copy accounted for: nobody can be holding one
              className={`flex gap-3 border-b border-(--secondary)/60 py-2.5 transition-opacity duration-(--motion-base) last:border-b-0 ${seen && unseen === 0 ? "opacity-40" : ""}`}
            >
              {/* the value, with the card's own colour (its ribbon) along the top */}
              <span
                className="grid size-7 flex-none place-items-center rounded-sm border-t-4 border-(--ribbon) bg-(--accent) text-small font-bold text-(--on-primary)"
                style={{ "--ribbon": `var(--card-${card.value})` } as CSSProperties}
              >
                {card.value}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="text-label font-semibold">{card.name}</strong>
                  <Hint text={seen ? `${unseen} of ${card.copies} not seen yet` : undefined}>
                    <span className="text-label text-muted-foreground tabular-nums">
                      {seen ? (
                        <>
                          <b className="text-foreground">{unseen}</b>/{card.copies}
                        </>
                      ) : (
                        <>×{card.copies}</>
                      )}
                    </span>
                  </Hint>
                </div>
                <p className="mt-0.5 text-tiny leading-[1.45] text-muted-foreground">{card.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function seenCounts(table: TableView): Partial<Record<GameCardId, number>> {
  const counts: Partial<Record<GameCardId, number>> = {};
  const add = (id: string | null | undefined) => {
    if (id && id in CARD_BY_ID) counts[id as GameCardId] = (counts[id as GameCardId] ?? 0) + 1;
  };
  for (const p of table.players) {
    p.hand.forEach(add);
    p.discards.forEach(add);
  }
  add(table.burn);
  return counts;
}
