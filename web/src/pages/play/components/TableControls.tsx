import type { ReactNode } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Presentation,
  Rabbit,
  RotateCcw,
  Settings2,
  Snail,
  Turtle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Speed } from "../config";
import type { GameStatus } from "../useGame";

type Props = {
  status: GameStatus;
  speed: Speed;
  fullscreen: boolean;
  cheatSheet: boolean;
  onNewGame: () => void;
  onSettings: () => void;
  onPause: () => void;
  onReveal: () => void;
  onSpeed: (speed: Speed) => void;
  onCheatSheet: () => void;
  onFullscreen: () => void;
  onPresent?: () => void; // spectators only: presentation mode, for recording
  newGameLabel?: string; // "New game", or "Replay again" for a replay
  settingsLabel?: string; // "Table settings", or "Edit LLN" for a replay
};

const SPEEDS: { value: Speed; label: string; icon: ReactNode }[] = [
  { value: "slow", label: "Slow", icon: <Snail /> },
  { value: "normal", label: "Normal", icon: <Turtle /> },
  { value: "fast", label: "Fast", icon: <Rabbit /> },
];

// The row of buttons above the table. Icons are lucide-react components
// (https://lucide.dev/icons): import one by name and it renders as an inline
// SVG in the current text colour. Every button has a Tooltip naming it and its
// keyboard shortcut (a Kbd); the shortcuts themselves are handled in Play.tsx.
export function TableControls(props: Props) {
  const { status } = props;

  return (
    <div className="flex flex-none items-center gap-1.5" role="toolbar" aria-label="Table controls">
      <Button type="button" className="rounded-full" onClick={props.onNewGame} disabled={!status.connected}>
        <RotateCcw aria-hidden="true" /> {props.newGameLabel ?? "New game"}
      </Button>

      {/* the three speeds share one pill: exactly one is on */}
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label="Speed"
        className="rounded-full bg-card p-0.5"
        value={props.speed}
        onValueChange={(v) => v && props.onSpeed(v as Speed)}
      >
        {SPEEDS.map((s) => (
          <Tooltip key={s.value}>
            <TooltipTrigger asChild>
              <ToggleGroupItem
                value={s.value}
                aria-label={`${s.label} speed`}
                className="size-7 rounded-full! border-0 p-0 aria-checked:bg-primary aria-checked:text-primary-foreground"
              >
                {s.icon}
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent>{s.label} speed</TooltipContent>
          </Tooltip>
        ))}
      </ToggleGroup>

      <IconButton
        label={status.paused ? "Resume" : "Pause"}
        kbd="Space"
        onClick={props.onPause}
        disabled={!status.connected || !status.running}
      >
        {status.paused ? <Play /> : <Pause />}
      </IconButton>

      <IconButton
        label="Reveal hands"
        kbd="R"
        pressed={status.reveal}
        onClick={props.onReveal}
        disabled={!status.connected}
      >
        {status.reveal ? <Eye /> : <EyeOff />}
      </IconButton>

      <IconButton label="Cheat sheet" kbd="C" pressed={props.cheatSheet} onClick={props.onCheatSheet}>
        <BookOpen />
      </IconButton>

      <IconButton label={props.fullscreen ? "Exit full screen" : "Full screen"} kbd="F" onClick={props.onFullscreen}>
        {props.fullscreen ? <Minimize2 /> : <Maximize2 />}
      </IconButton>

      {props.onPresent && (
        <IconButton label="Presentation mode" kbd="P" onClick={props.onPresent}>
          <Presentation />
        </IconButton>
      )}

      <IconButton label={props.settingsLabel ?? "Table settings"} onClick={props.onSettings}>
        <Settings2 />
      </IconButton>
    </div>
  );
}

type IconButtonProps = {
  label: string; // the tooltip, and what a screen reader says
  kbd?: string; // the keyboard shortcut, shown in the tooltip
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean; // a toggle: filled while on
  disabled?: boolean;
};

// A round outline button holding only an icon, filled while a toggle is on.
function IconButton({ label, kbd, onClick, children, pressed, disabled }: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="rounded-full bg-card data-on:border-primary data-on:bg-primary data-on:text-primary-foreground"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={pressed}
          data-on={pressed || undefined}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        {kbd && <Kbd>{kbd}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}
