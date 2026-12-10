import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { CARD_BY_ID, GAME_CARDS, type CardId } from "./cardData";

type Props = {
  id?: CardId;
  faceDown?: boolean;
  width?: string; // any CSS length: "84px", "var(--hand-w)"
  className?: string;
  style?: CSSProperties;
  slot?: string; // data-slot: where it lies on the Play table, for the animations (pages/play/motion)
};

// A playing card. Every size inside it is in cqw (1cqw = 1% of the card's
// width, thanks to @container), so --card-w alone scales the whole card.
// "paper": in dark mode the card keeps the light palette (index.css).
const ROOT =
  "paper @container relative flex-none aspect-[7/12] w-(--card-w) rounded-[calc(var(--card-w)*0.05)] border border-(--secondary) bg-(--surface) p-[calc(var(--card-w)*0.05)] shadow-(--shadow-float) transition-[translate,scale,box-shadow] duration-(--motion-base) ease-(--motion-ease)";

// the light line just inside the art and the back, like a printed frame
const FRAME =
  "before:pointer-events-none before:absolute before:inset-[4cqw] before:rounded-[1.5cqw] before:border-[0.8cqw] before:border-[rgb(250_250_246/60%)] before:content-['']";

export function Card({ id, faceDown, width, className, style, slot }: Props) {
  const css = { "--card-w": width ?? "200px", ...style } as CSSProperties;

  if (faceDown || !id) {
    return (
      <div className={cn(ROOT, className)} style={css} data-slot={slot}>
        <div className={`relative grid h-full place-items-center rounded-[3cqw] bg-(--primary-fill) ${FRAME}`}>
          <span className="text-center text-[20cqw] leading-none font-medium text-(--on-primary)">Love Letter</span>
        </div>
      </div>
    );
  }

  const info = CARD_BY_ID[id];
  const raised = info.letter === info.letter.toLowerCase(); // g, p: lifted so they sit like capitals

  return (
    <div className={cn(ROOT, className)} style={css} data-slot={slot}>
      <div className="flex h-full flex-col gap-[4cqw]">
        <div
          className={`relative grid aspect-square place-items-center rounded-[3cqw] bg-(--accent) text-(--on-primary) ${FRAME}`}
        >
          <span className="absolute top-[6cqw] left-[8cqw] text-[22cqw] leading-none font-bold">{info.value}</span>
          <span className={`text-[60cqw] leading-none font-bold ${raised ? "-translate-y-[5cqw]" : ""}`}>
            {info.letter}
          </span>
        </div>

        <div className="flex flex-col gap-[1.5cqw] px-[1.5cqw]">
          <div className="flex items-center justify-between gap-[2cqw]">
            <h3 className="text-[11cqw] font-bold tracking-[-0.02em] text-(--text)">{info.name}</h3>
            {/* one tick per copy in the deck: Guard has 5, Princess has 1 */}
            <div className="flex gap-[2.5cqw]" aria-label={`${info.copies} in the deck`}>
              {Array.from({ length: info.copies }, (_, i) => (
                <span key={i} className="size-[5cqw] rounded-[0.7cqw] bg-(--accent-soft)" />
              ))}
            </div>
          </div>
          <p className="text-[6.4cqw] leading-[1.4] text-(--text-muted)">{info.text}</p>
        </div>
      </div>

      {/* only the eight game cards (not Home's Play / Simulate / Stats) */}
      {GAME_CARDS.includes(info) && <Ribbon value={info.value} />}
    </div>
  );
}

// The card's own colour (--card-1 ... --card-8 in index.css) as a triangle in
// the bottom-left corner. That corner stays in view when cards overlap (each card
// covers the right side of the one before it, in hands and discard piles), and
// it's empty paper on every card. Decoration only: it says nothing the number
// doesn't. -1px: over the card's border, so it runs to the very edge. The
// gradient is a darker line along the long side, so the pale Princess still shows.
function Ribbon({ value }: { value: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-px -left-px size-[34cqw] rounded-bl-[calc(var(--card-w)*0.05)] bg-(--ribbon) bg-[linear-gradient(to_top_right,transparent_calc(50%-1.2cqw),rgb(0_0_0/18%)_calc(50%-1.2cqw))] [clip-path:polygon(0_0,0_100%,100%_100%)]"
      style={{ "--ribbon": `var(--card-${value})` } as CSSProperties}
    />
  );
}
