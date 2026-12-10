import { Badge } from "@/components/ui/badge";

// The state of a simulation run as a small pill: queued, running (green, with a
// pulsing dot), done, outdated (amber: made by an older stats format), failed
// (red), stopped. The colours are the status tokens in index.css.
const LOOK: Record<string, string> = {
  running: "bg-accent text-link",
  outdated: "bg-warn text-warn-foreground",
  failed: "bg-error text-error-foreground",
  stopped: "bg-error text-error-foreground",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="secondary"
      className={`h-5 bg-muted px-2 text-[0.625rem] font-bold tracking-[0.06em] text-muted-foreground uppercase ${LOOK[status] ?? ""} ${className ?? ""}`}
    >
      {status === "running" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {status}
    </Badge>
  );
}
