import { NavLink } from "react-router-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { THEME_CHOICES, useTheme, type ThemeChoice } from "../theme";
import "./Header.css";

export function Header() {
  return (
    <header className="topbar">
      <NavLink to="/" className="wordmark">
        Love Letter Strategy
      </NavLink>
      <span className="version">v1.0</span>

      <nav className="navigation">
        {/* New: play, watch or simulate (pages/setup). History: every simulation run. */}
        <NavLink to="/new" className="navigation__link">
          New
        </NavLink>

        <NavLink to="/stats" className="navigation__link">
          History
        </NavLink>
      </nav>

      <ThemeMenu />
    </header>
  );
}

// The theme menu: the button shows the current choice's icon; the menu
// (shadcn DropdownMenu: keyboard, Escape and click-outside built in) picks
// Light / Dark / System.
function ThemeMenu() {
  const { choice, setChoice } = useTheme();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="ml-auto rounded-full text-muted-foreground"
              aria-label="Theme"
            >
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
  return <footer className="footer">made with {"<3"} by timone34</footer>;
}
