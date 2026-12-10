import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// "01 Seats   a note ...   [action]": the numbered heading above each part of a
// setup page. The number is in the accent green; the action sits on the right.
export function SectionTitle({
  n,
  title,
  note,
  action,
  className,
}: {
  n: number;
  title: string;
  note?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3.5 flex flex-wrap items-baseline gap-x-4 gap-y-1", className)}>
      <h2 className="text-body font-semibold tracking-[-0.02em] whitespace-nowrap">
        <span className="mr-1 font-medium text-link">0{n}</span> {title}
      </h2>
      {note && <p className="text-label text-muted-foreground [&_strong]:text-foreground">{note}</p>}
      {action && <div className="ml-auto flex items-center gap-2">{action}</div>}
    </div>
  );
}
