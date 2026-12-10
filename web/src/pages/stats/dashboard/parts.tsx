import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

// Layout pieces of the dashboard: a panel (one chart or table), a key-number
// tile, a legend, and the caps label used above small groups.

// One chart or table, on a shadcn Card. The note (how to read it) sits under
// the title. `action` is a control on the right of the title row.
export function Panel({
  title,
  note,
  action,
  className = "",
  children,
}: {
  title: string;
  note?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={`min-w-0 gap-4 p-5 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex max-w-[110ch] min-w-0 flex-1 basis-80 flex-col gap-1">
          <h3 className="flex min-h-7 items-center text-small font-semibold">{title}</h3>
          {note && <p className="text-label text-pretty text-muted-foreground">{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </Card>
  );
}

// A key number: caps label, the number, one line of context.
export function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "good" | "bad";
}) {
  return (
    <Card size="sm" className="min-w-0 gap-1.5 px-4 py-3.5">
      <Caps>{label}</Caps>
      <span
        className={`text-section leading-none font-semibold tracking-tight [font-variant-numeric:proportional-nums] ${
          tone === "good" ? "text-link" : tone === "bad" ? "text-destructive" : ""
        }`}
      >
        {value}
      </span>
      {sub && <span className="truncate text-label text-muted-foreground">{sub}</span>}
    </Card>
  );
}

export function Caps({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`text-tiny font-semibold tracking-[0.08em] text-muted-foreground uppercase ${className}`}>
      {children}
    </span>
  );
}

// Swatches with names, for charts whose colours aren't the players'.
export function Legend({ items }: { items: { label: string; color: string; group?: string }[] }) {
  const groups = [...new Set(items.map((i) => i.group ?? ""))];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-label">
      {groups.map((g) => (
        <span key={g} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {g && <span className="text-muted-foreground">{g}:</span>}
          {items
            .filter((i) => (i.group ?? "") === g)
            .map((i) => (
              <span key={i.label} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
                {i.label}
              </span>
            ))}
        </span>
      ))}
    </div>
  );
}
