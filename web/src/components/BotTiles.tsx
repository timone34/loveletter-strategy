import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BotFamily, BotInfo } from "../pages/play/useBots";
import { initial } from "./initial";
import "./BotTiles.css";

// Seat tiles and the bot library, shared by the Play setup page (/play) and
// the Simulate page (/simulate). A seat tile shows who sits where and lets you
// rename them; clicking it makes it the seat the library fills.

export type SeatedBot = { name: string; bot: string }; // bot = strategy id

export const NAME_LIMIT = 24; // matches the server

export function SeatLabel({ seat }: { seat: number }) {
  return (
    <div className="tile__top">
      <span className="tile__seat">Seat {seat + 1}</span>
      {seat === 0 && <span className="tile__tag">Deals first</span>}
      {seat === 1 && <span className="tile__tag">Starts</span>}
    </div>
  );
}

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
    <div className={`tile tile--you ${random ? "tile--random" : ""}`}>
      {random ? (
        <div className="tile__top">
          <span className="tile__seat">Seat ?</span>
          <span className="tile__tag">Random</span>
        </div>
      ) : (
        <SeatLabel seat={seat} />
      )}
      <div className="tile__identity">
        <span className="tile__avatar" aria-hidden="true">
          {initial(name, "Y")}
        </span>
        <input
          className="tile__name"
          value={name}
          maxLength={NAME_LIMIT}
          aria-label="Your name"
          onChange={(e) => onName(e.target.value)}
        />
      </div>
      <div className="tile__foot">
        <span className="tile__bot">You</span>
        {!random && (
          <span className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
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
    <div className={`tile ${active ? "tile--active" : ""}`} onClick={onActivate}>
      <SeatLabel seat={seat} />
      <div className="tile__identity">
        <span className="tile__avatar" aria-hidden="true">
          {initial(opponent.name)}
        </span>
        <input
          className="tile__name"
          value={opponent.name}
          maxLength={NAME_LIMIT}
          aria-label={`Name of the player in seat ${seat + 1}`}
          onChange={(e) => onName(e.target.value)}
        />
      </div>
      <div className="tile__foot">
        {bot?.description ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="tile__bot">{bot.name}</span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{bot.description}</TooltipContent>
          </Tooltip>
        ) : (
          <span className="tile__bot">{bot?.name ?? opponent.bot}</span>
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
    <div className={`bot ${selected ? "bot--selected" : ""}`}>
      <button type="button" className="bot__pick" aria-pressed={selected} onClick={onPick}>
        <span className="bot__head">
          <strong className="bot__name">{family.family}</strong>
          <code className="bot__id">{shown.id}</code>
        </span>
        <span className="bot__desc">{shown.description}</span>
      </button>
      <span className="bot__foot">
        <span className="flex flex-wrap gap-1">
          {seatedAt.map((s) => (
            <Badge key={s} variant="secondary" className="bg-accent text-link">
              Seat {s}
            </Badge>
          ))}
        </span>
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
