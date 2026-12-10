import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/Hint";
import { CARD_BY_ID } from "../../../components/cardData";
import { Heart } from "../../../components/Heart";
import { Shield } from "../../../components/Shield";
import { initial } from "../../../components/initial";
import type { PlayerView } from "../types";
import { CardRow } from "./CardRow";
import { seatColor } from "../seatColor";

export type SeatVariant = "opponent" | "you" | "corner";

type Props = {
  player: PlayerView;
  winsNeeded: number;
  variant?: SeatVariant; // opponent: the row across the top; you: the big seat at the bottom; corner: watching
  zoom?: "down" | "up"; // which way face-up cards grow on hover (up for seats along the bottom)
  onPickCard?: (index: number) => void; // set while you're choosing a card
  pickable?: boolean[];
  picked?: number | null; // the card you chose, while you pick its target or guess
  onTarget?: () => void; // set while you're choosing a target and this seat is one
  targetKey?: number; // the number key that picks this seat as the target
  dealer?: boolean; // this player dealt the round: shows the dealer button
};

// Above this many round wins needed, hearts show as "♥ 2/7" instead of a row of hearts.
const MAX_HEART_ROW = 5;

// Card sizes per seat. The lengths themselves are set on the felt (Play.tsx),
// so they can shrink with a short window.
const SIZES: Record<SeatVariant, { hand: string; discard: string; overlap: number }> = {
  opponent: { hand: "var(--opp-hand-w)", discard: "var(--opp-pile-w)", overlap: 0.6 },
  corner: { hand: "var(--corner-hand-w)", discard: "var(--corner-pile-w)", overlap: 0.45 },
  you: { hand: "var(--you-hand-w)", discard: "var(--you-pile-w)", overlap: -0.05 },
};

// light lines and text on the felt (the same in both themes)
const DASHED = "rounded-lg border-[1.5px] border-dashed border-[rgb(250_250_246/22%)]";
const BADGE = "grid size-[1.35rem] flex-none cursor-help place-items-center rounded-full";

export function PlayerSeat({
  player,
  winsNeeded,
  variant = "opponent",
  zoom = variant === "you" ? "up" : "down",
  onPickCard,
  pickable,
  picked,
  onTarget,
  targetKey,
  dealer,
}: Props) {
  const size = SIZES[variant];
  const discardTotal = player.discards.reduce((sum, id) => sum + CARD_BY_ID[id].value, 0);
  const out = player.rejected ? "opacity-45" : "";

  return (
    // data-seat: where badges like "Rejected" pop up (motion/FlightLayer.tsx).
    // While targeting, the whole seat is a button (or press the number on its badge).
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3.5 rounded-xl border border-[rgb(250_250_246/12%)] px-4.5 pt-3.5 pb-4.5 text-(--on-primary) glass",
        "shadow-[inset_0_1px_0_rgb(250_250_246/10%),0_14px_30px_-20px_rgb(0_0_0/55%)] transition-[border-color,box-shadow] duration-(--motion-base)",
        variant === "you" && "w-[calc(var(--you-hand-w)*5)] justify-self-center",
        player.active &&
          "border-[rgb(250_250_246/50%)] shadow-[inset_0_1px_0_rgb(250_250_246/14%),0_0_0_4px_rgb(250_250_246/7%),0_0_44px_-8px_rgb(201_203_178/50%)]",
        onTarget &&
          "animate-beckon cursor-pointer border-[rgb(250_250_246/45%)] outline-none hover:animate-none hover:border-(--on-primary) hover:shadow-[inset_0_1px_0_rgb(250_250_246/14%),0_0_0_4px_rgb(250_250_246/18%),0_0_44px_-8px_rgb(250_250_246/60%)] focus-visible:animate-none focus-visible:border-(--on-primary) motion-reduce:animate-none",
      )}
      data-seat={player.seat}
      style={{ "--seat-color": seatColor(player.seat) } as CSSProperties}
      onClick={onTarget}
      role={onTarget ? "button" : undefined}
      tabIndex={onTarget ? 0 : undefined}
      aria-label={onTarget ? `Target ${player.name}` : undefined}
      onKeyDown={onTarget ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onTarget()) : undefined}
    >
      <div className="flex items-center gap-2.5">
        {/* the ring in the player's colour, as in the log */}
        <div
          className={`grid size-8 flex-none place-items-center rounded-full border border-white/27 bg-[rgb(250_250_246/14%)] text-label font-bold shadow-[0_0_0_2px_var(--seat-color)] ${player.rejected ? "opacity-45 grayscale-80" : ""}`}
          aria-hidden="true"
        >
          {initial(player.name)}
        </div>
        <span className={`min-w-0 flex-1 ${out}`}>
          <strong className="block truncate text-label font-semibold">{player.name}</strong>
          <small className="mt-px block truncate text-tiny text-[rgb(250_250_246/67%)]">
            Seat {player.seat + 1} · {player.strategy}
          </small>
        </span>

        <div className="ml-auto flex flex-none items-center gap-1.5">
          {onTarget && targetKey !== undefined && (
            // the key that targets this seat (Play.tsx), like a key cap
            <kbd
              className="grid h-[1.35rem] min-w-[1.35rem] flex-none place-items-center rounded-md bg-(--on-primary) px-1 font-sans text-label font-bold text-[#2f3a24] shadow-[0_2px_0_rgb(0_0_0/30%)]"
              aria-hidden="true"
            >
              {targetKey}
            </kbd>
          )}
          {dealer && (
            <Hint text="Dealer">
              {/* the dealer button: a small white token, as on a card table */}
              <span
                className={`${BADGE} bg-(--on-primary) text-tiny font-extrabold text-[#262620] shadow-[0_2px_4px_rgb(0_0_0/35%),inset_0_0_0_2px_rgb(0_0_0/12%)]`}
                role="img"
                aria-label="Dealer"
              >
                D
              </span>
            </Hint>
          )}
          {/* status as small icons; hover for the word. "Rejected" is shown in the hand slot */}
          {player.active && (
            <Hint text="Playing">
              <span className={`${BADGE} bg-(--surface)`} role="img" aria-label="Playing">
                <span className="size-[0.4rem] animate-blink rounded-full bg-(--primary-fill) motion-reduce:animate-none" />
              </span>
            </Hint>
          )}
          {player.protected && (
            <Hint text="Protected">
              <span
                className={`${BADGE} border border-[rgb(250_250_246/30%)] text-label`}
                role="img"
                aria-label="Protected"
              >
                <Shield />
              </span>
            </Hint>
          )}

          <span
            className="flex flex-none items-center gap-0.5 text-small leading-none"
            role="img"
            aria-label={`${player.roundWins} of ${winsNeeded} round wins`}
          >
            {/* outline = still to win, filled = won */}
            {winsNeeded > MAX_HEART_ROW ? (
              <>
                <Heart className="text-(--on-primary)" />
                <span className="ml-0.5 text-label font-semibold">
                  {player.roundWins}/{winsNeeded}
                </span>
              </>
            ) : (
              Array.from({ length: winsNeeded }, (_, i) => (
                <Heart
                  key={i}
                  filled={i < player.roundWins}
                  className={i < player.roundWins ? "text-(--on-primary)" : "text-[rgb(250_250_246/40%)]"}
                />
              ))
            )}
          </span>
        </div>
      </div>

      <div
        className={`flex items-end ${variant === "you" ? "gap-8" : "gap-6"}`}
        style={{ "--hand-card-w": size.hand } as CSSProperties}
      >
        {/* the hand always has room for two cards (you hold two on your turn),
            so the discard area next to it keeps the same size all round */}
        {player.rejected ? (
          // same size as the hand, so nothing moves
          <div
            className={`grid h-[calc(var(--card-w)*12/7)] w-[calc(var(--card-w)*(2-var(--overlap)))] flex-none place-items-center bg-[rgb(var(--shadow)/22%)] text-tiny font-semibold tracking-[0.08em] text-[rgb(250_250_246/70%)] uppercase ${DASHED}`}
            style={{ "--card-w": size.hand, "--overlap": size.overlap } as CSSProperties}
          >
            Rejected
          </div>
        ) : (
          <CardRow
            cards={player.hand}
            width={size.hand}
            overlap={size.overlap}
            className="w-[calc(var(--card-w)*(2-var(--overlap)))] flex-none"
            slot={`s${player.seat}-h`}
            onPick={onPickCard}
            pickable={pickable}
            picked={picked}
            zoom={zoom}
          />
        )}
        <div className="flex h-[calc(var(--hand-card-w)*12/7)] min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-tiny tracking-[0.08em] text-[rgb(250_250_246/60%)] uppercase">
            Discards · {discardTotal} total
          </p>
          <div className={`min-w-0 p-1 ${DASHED}`}>
            <CardRow
              cards={player.discards}
              width={size.discard}
              overlap={0.6}
              fit
              zoom={zoom}
              slot={`s${player.seat}-d`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
