import { Hint } from "@/components/Hint";
import { NavLink } from "react-router-dom";
import { Monitor, Moon, Plus, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRuns } from "@/sims/api";
import { isActive } from "@/sims/types";
import { THEME_CHOICES, useTheme, type ThemeChoice } from "../theme";

// The same side padding as the pages' own content, so the wordmark lines up.
const GUTTER = "px-[clamp(20px,4vw,64px)]";

// The site's top bar: wordmark, the pages, and on the right "New" (the setup
// page: play, watch or simulate) and the theme menu. A link is "active" on its
// own page and the pages under it (History stays lit on a run's Stats page).
export function Header() {
  return (
    <header className={cn("flex h-16 shrink-0 items-center gap-8 border-b", GUTTER)}>
      <NavLink to="/" className="flex items-baseline gap-2 font-semibold whitespace-nowrap text-link">
        Love Letter Strategy
        {/* the site's version; keep it in step with "version" in web/package.json */}
        <span className="text-label font-normal text-muted-foreground">v1.2.0</span>
      </NavLink>

      <nav className="flex items-center gap-1" aria-label="Pages">
        <NavItem to="/stats">
          History
          <RunningDot />
        </NavItem>
        {/* a page still to come (docs/ui-overhaul.md, Q9): the bot ladder */}
        <NavItem to="/replay">Replay</NavItem>
        <NavItem to="/bots">
          Bots
          <Badge variant="outline" className="h-4 px-1.5 text-[10px] tracking-wide text-muted-foreground uppercase">
            soon
          </Badge>
        </NavItem>
      </nav>

      <div className="ml-auto flex items-center gap-3">
        <Button asChild size="sm">
          <NavLink to="/new">
            <Plus aria-hidden="true" />
            New
          </NavLink>
        </Button>
        <ThemeMenu />
      </div>
    </header>
  );
}

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "inline-flex h-8 items-center gap-2 rounded-md px-3 text-small font-medium transition-colors",
          isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
        )
      }
    >
      {children}
    </NavLink>
  );
}

// a small pulsing dot while a simulation is queued or running
function RunningDot() {
  const { runs } = useRuns();
  if (!runs?.some(isActive)) return null;
  return (
    <Hint text="A simulation is running" side="bottom">
      <span className="relative flex size-2" role="img" aria-label="A simulation is running">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-primary" />
      </span>
    </Hint>
  );
}

// The theme menu: the button shows the current choice's icon; the menu
// (shadcn DropdownMenu: keyboard, Escape and click-outside built in) picks
// Light / Dark / System.
export function ThemeMenu() {
  const { choice, setChoice } = useTheme();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="rounded-full text-muted-foreground" aria-label="Theme">
              <ThemeIcon choice={choice} />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Theme</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuRadioGroup value={choice} onValueChange={(v) => setChoice(v as ThemeChoice)}>
          {THEME_CHOICES.map((c) => (
            <DropdownMenuRadioItem key={c.value} value={c.value}>
              <ThemeIcon choice={c.value} />
              {c.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// sun = light, moon = dark, screen = follow the system
function ThemeIcon({ choice }: { choice: ThemeChoice }) {
  const Icon = { light: Sun, dark: Moon, system: Monitor }[choice];
  return <Icon aria-hidden="true" />;
}

export function Footer() {
  return (
    <footer className={cn("flex h-12 shrink-0 items-center justify-end text-label text-muted-foreground", GUTTER)}>
      made with {"<3"} by timone34
    </footer>
  );
}
