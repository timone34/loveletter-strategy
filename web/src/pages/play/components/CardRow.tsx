import type { CSSProperties } from "react";
import { Card } from "../../../components/Card";
import { CARD_BY_ID, type CardId } from "../../../components/cardData";

type Props = {
  cards: (CardId | null)[]; // null = face down
  width: string; // any CSS length, e.g. "var(--hand-w)"
  overlap?: number; // 0 = side by side, 0.6 = each card covers 60% of the previous
  fit?: boolean; // squeeze the overlap when the row runs out of room, instead of overflowing
  zoom?: "down" | "up"; // face-up cards grow on hover to be read: hanging down (opponents) or up (your seat)
  className?: string;
  onPick?: (index: number) => void; // makes the cards clickable
  pickable?: boolean[]; // per card; missing = pickable
  picked?: number | null; // the card you chose: stays raised while you pick its target or guess
  label?: (id: CardId) => string; // what clicking a card does, for screen readers (default "Play the ...")
  slot?: string; // card i gets data-slot `${slot}${i}`, e.g. "s2-h" -> "s2-h0" (see motion/plan.ts)
};

const ZOOM = {
  down: "origin-top cursor-zoom-in hover:relative hover:z-5 hover:scale-180 hover:shadow-[0_26px_40px_-18px_rgb(0_0_0/60%)]",
  up: "origin-bottom cursor-zoom-in hover:relative hover:z-5 hover:-translate-y-2 hover:scale-130 hover:shadow-[0_26px_40px_-18px_rgb(0_0_0/60%)]",
};

// the card you chose, held up while you pick its target or guess
const PICKED =
  "relative z-5 -translate-y-4 scale-106 shadow-[0_28px_40px_-18px_rgb(var(--shadow)/0.5),0_0_34px_-2px_rgb(250_250_246/60%)]";

// a card you can play: a soft glow behind it, lifting on hover or focus
const PICK =
  "shadow-[0_18px_30px_-18px_rgb(var(--shadow)/0.45),0_0_26px_-4px_rgb(250_250_246/45%)] group-hover/pick:-translate-y-4 group-hover/pick:scale-106 group-hover/pick:shadow-[0_28px_40px_-18px_rgb(var(--shadow)/0.5),0_0_34px_-2px_rgb(250_250_246/60%)] group-focus-visible/pick:-translate-y-4 group-focus-visible/pick:scale-106 group-active/pick:-translate-y-2.5 group-active/pick:scale-102";

// A row of cards, overlapping by `overlap`. A fit row (the discard piles)
// puts each card in a slot as wide as its visible part; the slots can shrink,
// so with many cards they overlap more instead of overflowing. The last card
// keeps its full width.
export function CardRow({
  cards,
  width,
  overlap = 0,
  fit = false,
  zoom,
  className = "",
  onPick,
  pickable,
  picked,
  label = (id) => `Play the ${CARD_BY_ID[id].name}`,
  slot,
}: Props) {
  const style = { "--card-w": width, "--overlap": overlap } as CSSProperties;
  const row = fit
    ? "min-w-0"
    : // every card after the first slides under the one before it
      "[&>*+*]:ml-[calc(var(--card-w)*var(--overlap)*-1)]";

  return (
    // min-height: keeps the row's height when empty, so the layout doesn't jump
    <div className={`flex min-h-[calc(var(--card-w)*12/7)] items-center ${row} ${className}`} style={style}>
      {cards.map((id, i) => {
        const card = (
          <Card
            key={i}
            id={id ?? undefined}
            faceDown={id === null}
            width={width}
            slot={slot && `${slot}${i}`}
            className={i === picked ? PICKED : id !== null && zoom && !onPick ? ZOOM[zoom] : undefined}
          />
        );
        if (fit)
          return (
            <div
              key={i}
              className="min-w-0 flex-[0_1_calc(var(--card-w)*(1-var(--overlap)))] last:w-(--card-w) last:flex-none hover:relative hover:z-5"
            >
              {card}
            </div>
          );
        if (!onPick) return card;

        const enabled = pickable?.[i] ?? true;
        return (
          <button
            key={i}
            type="button"
            className="group/pick block flex-none rounded-[calc(var(--card-w)*0.05)] outline-none disabled:cursor-not-allowed"
            disabled={!enabled}
            onClick={() => onPick(i)}
            aria-label={id ? label(id) : "Play this card"}
          >
            <Card
              id={id ?? undefined}
              faceDown={id === null}
              width={width}
              slot={slot && `${slot}${i}`}
              className={enabled ? PICK : "opacity-50"}
            />
          </button>
        );
      })}
    </div>
  );
}
