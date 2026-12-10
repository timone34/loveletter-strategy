import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// A page's title block: a small line above (where you are), the title, a line
// of description, and the page's buttons on the right.
export function PageHeader({
  eyebrow,
  title,
  children,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end gap-x-8 gap-y-4", className)}>
      <div className="mr-auto min-w-0">
        {eyebrow && <p className="mb-1 text-label text-muted-foreground">{eyebrow}</p>}
        <h1 className="text-page leading-tight font-bold tracking-tight">{title}</h1>
        {children && <p className="mt-1.5 text-body text-muted-foreground">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
