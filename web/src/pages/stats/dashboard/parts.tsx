import { Info } from "lucide-react";
import type { ReactNode } from "react";

// Layout pieces of the dashboard: a panel (one chart or table), a key-number
// tile, a legend, and the caps label used above small groups.

// One chart or table. The note (how to read it) sits behind the info icon;
// hover it. `action` is a control on the right of the title row.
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
    <section className={`flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5 ${className}`}>
      <header className="flex min-h-7 flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-small font-semibold">
          {title}
          {note && (
            <span title={note} aria-label={note} className="cursor-help text-muted-foreground hover:text-foreground">
              <Info className="size-3.5" />
            </span>
          )}
        </h3>
        {action}
      </header>
      {children}
    </section>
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
    <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border bg-card px-4 py-3.5">
      <Caps>{label}</Caps>
      <span
        className={`text-section leading-none font-semibold tracking-tight [font-variant-numeric:proportional-nums] ${
          tone === "good" ? "text-link" : tone === "bad" ? "text-destructive" : ""
        }`}
      >
        {value}
      </span>
      {sub && <span className="truncate text-label text-muted-foreground">{sub}</span>}
    </div>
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
