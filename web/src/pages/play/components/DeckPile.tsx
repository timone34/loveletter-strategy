import type { CSSProperties } from "react";
import { Card } from "../../../components/Card";
import { CARD_BY_ID, type CardId } from "../../../components/cardData";

type Props = {
  count: number;
  inRound: boolean; // a round is being played: the burned card lies beside the deck
  burn: CardId | null; // the burned card, only known with "reveal hands" on
  burnTaken: boolean; // a Prince on an empty deck handed it out
};

const W = "var(--deck-w)"; // set on the felt (Play.tsx), as wide as the opponents' hands
const BOX = "relative aspect-[7/12] w-(--deck-w)";
const LABEL =
  "rounded-full border border-[rgb(250_250_246/22%)] px-3 py-1 text-label whitespace-nowrap text-[rgb(250_250_246/80%)]";

// The middle of the table: the burned card set aside (left) and the deck (right),
// each with a label under it. data-slot="burn" / "deck" are where the
// animations fly cards from and to (motion/plan.ts).
export function DeckPile({ count, inRound, burn, burnTaken }: Props) {
  const layers = Math.min(count, 5); // the stack's thickness, not the real count
  const burnOnTable = inRound && !burnTaken;

  return (
    <div className="flex items-start gap-7">
      <div className="flex flex-col items-center gap-4">
        <div className={BOX}>
          {burnOnTable ? (
            // set aside: a little dimmer than the deck
            <Card id={burn ?? undefined} faceDown={!burn} width={W} className="brightness-92" slot="burn" />
          ) : (
            // where the burned card was (before the first round, or after a Prince took it)
            <div className="size-full rounded-lg border-[1.5px] border-dashed border-[rgb(250_250_246/22%)]" />
          )}
        </div>
        <p className={`${LABEL} border-dashed text-[rgb(250_250_246/70%)]`}>
          {burnTaken ? "Burned · drawn" : burn && burnOnTable ? `Burned · ${CARD_BY_ID[burn].name}` : "Burned"}
        </p>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className={BOX} data-slot="deck">
          {Array.from({ length: layers }, (_, i) => (
            <Card
              key={i}
              faceDown
              width={W}
              // each layer a little up and left: a stack
              className="absolute top-[calc(var(--i)*-2px)] left-[calc(var(--i)*-1px)]"
              style={{ "--i": i } as CSSProperties}
            />
          ))}
        </div>
        <p className={`${LABEL} bg-black/14`}>
          <strong className="text-(--on-primary)">{count} cards left</strong>
        </p>
      </div>
    </div>
  );
}
