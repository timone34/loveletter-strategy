import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BotFamily, BotInfo } from "../pages/play/useBots";
import { cn } from "@/lib/utils";
import { initial } from "./initial";

// Seat tiles and the bot library, shared by the Play setup page (/play) and
// the Simulate page (/simulate). A seat tile shows who sits where and lets you
// rename them; clicking it makes it the seat the library fills.
//
// Your own tile (Play mode) is inverted: green with light text. The `you`
// group class lets its children switch colours with group-data-[you=true].

// the tile's box; the active seat (the one the library fills) gets a ring
const TILE =
  "group/tile flex min-h-[170px] cursor-pointer flex-col gap-4 rounded-xl border bg-card px-[1.1rem] py-4 transition-[border-color,box-shadow] duration-(--motion-base) hover:border-[var(--accent)] data-[active=true]:border-primary data-[active=true]:ring-3 data-[active=true]:ring-accent data-[you=true]:cursor-default data-[you=true]:border-primary data-[you=true]:bg-primary data-[you=true]:text-primary-foreground";

export type SeatedBot = { name: string; bot: string }; // bot = strategy id

export const NAME_LIMIT = 24; // matches the server

export function SeatLabel({ seat, tag }: { seat: number | null; tag?: string }) {
  tag ??= seat === 0 ? "Deals first" : seat === 1 ? "Starts" : undefined;
  return (
    <div className="flex h-5 items-center gap-2">
      <span className="text-tiny font-semibold tracking-[0.08em] uppercase opacity-65">
        Seat {seat === null ? "?" : seat + 1}
      </span>
      {tag && (
        <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-tiny font-semibold group-data-[you=true]/tile:bg-primary-foreground/15">
          {tag}
        </span>
      )}
    </div>
  );
}

// avatar + the name, edited in place: looks like text until hovered or focused
function Identity({
  letter,
  name,
  label,
  onName,
}: {
  letter: string;
  name: string;
  label: string;
  onName: (name: string) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="grid size-10 flex-none place-items-center rounded-full bg-[var(--accent)] font-bold text-primary-foreground group-data-[you=true]/tile:bg-card group-data-[you=true]/tile:text-link"
        aria-hidden="true"
      >
        {letter}
      </span>
      <input
        className="-ml-1.5 w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-body font-bold tracking-tight transition-colors outline-none hover:border-border group-data-[you=true]/tile:hover:border-primary-foreground/45 focus:border-primary focus:bg-background group-data-[you=true]/tile:focus:border-primary-foreground/45 group-data-[you=true]/tile:focus:bg-primary-foreground/10"
        value={name}
        maxLength={NAME_LIMIT}
        aria-label={label}
        onChange={(e) => onName(e.target.value)}
      />
    </div>
  );
}

// bottom row of a tile: who plays (the bot) and a button
const FOOT =
  "mt-auto flex items-center justify-between gap-2 border-t pt-3 group-data-[you=true]/tile:border-primary-foreground/20";
const BOT_NAME = "truncate text-label font-semibold";

// Your own seat (Play mode): inverted colours, ← → to change seats.
export function YouTile({
  seat,
  random,
  name,
  onName,
  onMove,
}: {
  seat: number;
  random: boolean;
  name: string;
  onName: (name: string) => void;
  onMove: (delta: number) => void;
}) {
  return (
    <div
      data-you="true"
      className={cn(TILE, random && "border-dashed border-primary-foreground outline outline-primary")}
    >
      <SeatLabel seat={random ? null : seat} tag={random ? "Random" : undefined} />
      <Identity letter={initial(name, "Y")} name={name} label="Your name" onName={onName} />
      <div className={FOOT}>
        <span className={BOT_NAME}>You</span>
        {!random && (
          <span className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="border-primary-foreground/35 bg-transparent text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
              onClick={() => onMove(-1)}
              disabled={seat === 0}
              aria-label="Move one seat left"
            >
              <ArrowLeft />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="border-primary-foreground/35 bg-transparent text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
              onClick={() => onMove(1)}
              disabled={seat === 3}
              aria-label="Move one seat right"
            >
              <ArrowRight />
            </Button>
          </span>
        )}
      </div>
    </div>
  );
}

export function BotTile({
  seat,
  opponent,
  bot,
  active,
  onActivate,
  onName,
}: {
  seat: number;
  opponent: SeatedBot;
  bot: BotInfo | undefined;
  active: boolean;
  onActivate: () => void;
  onName: (name: string) => void;
}) {
  return (
    // clicking anywhere on the tile picks it; the button below is the keyboard way in
    <div className={TILE} data-active={active} onClick={onActivate}>
      <SeatLabel seat={seat} />
      <Identity
        letter={initial(opponent.name)}
        name={opponent.name}
        label={`Name of the player in seat ${seat + 1}`}
        onName={onName}
      />
      <div className={FOOT}>
        {bot?.description ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className={BOT_NAME}>{bot.name}</span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{bot.description}</TooltipContent>
          </Tooltip>
        ) : (
          <span className={BOT_NAME}>{bot?.name ?? opponent.bot}</span>
        )}
        <Button
          type="button"
          variant={active ? "default" : "outline"}
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onActivate();
          }}
          aria-pressed={active}
        >
          {active ? "Choosing" : "Change"}
        </Button>
      </div>
    </div>
  );
}

// One card per bot family. `shown` is the version on the card: clicking the
// card seats it, the dropdown switches it (versions = the ones to offer).
export function LibraryTile({
  family,
  shown,
  versions,
  selected,
  seatedAt,
  onPick,
  onVersion,
}: {
  family: BotFamily;
  shown: BotInfo;
  versions: BotInfo[];
  selected: boolean;
  seatedAt: number[];
  onPick: () => void;
  onVersion: (id: string) => void;
}) {
  return (
    // a div, not a button: the version dropdown can't sit inside a <button>
    <div
      data-selected={selected}
      className="flex min-h-[140px] flex-col gap-2 rounded-xl border bg-card/60 px-[1.1rem] py-4 transition-colors duration-(--motion-fast) hover:border-[var(--accent)] hover:bg-card has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-[selected=true]:border-primary data-[selected=true]:bg-card data-[selected=true]:ring-1 data-[selected=true]:ring-primary data-[selected=true]:ring-inset"
    >
      <button
        type="button"
        className="flex flex-1 cursor-pointer flex-col gap-2 text-left outline-none"
        aria-pressed={selected}
        onClick={onPick}
      >
        <span className="flex items-baseline justify-between gap-3">
          <strong className="text-small tracking-tight">{family.family}</strong>
          <code className="font-sans text-tiny text-muted-foreground">{shown.id}</code>
        </span>
        <span className="text-label leading-normal text-muted-foreground">{shown.description}</span>
      </button>
      <span className="mt-auto flex items-center justify-between gap-2">
        {/* one chip for every seat this bot sits in: "Seat 2", "Seats 2, 3, 4" */}
        {seatedAt.length > 0 && (
          <Badge variant="secondary" className="bg-accent text-link">
            {seatedAt.length === 1 ? "Seat" : "Seats"} {seatedAt.join(", ")}
          </Badge>
        )}
        {versions.length > 1 ? (
          <Select value={shown.id} onValueChange={onVersion}>
            <SelectTrigger size="sm" className="ml-auto min-w-20" aria-label={`${family.family} version`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {versions.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.version}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          shown.version && (
            <Badge variant="outline" className="ml-auto text-muted-foreground">
              {shown.version}
            </Badge>
          )
        )}
      </span>
    </div>
  );
}
