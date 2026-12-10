import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Footer, Header } from "./Header";

// Every page's frame: the top bar, the page itself, the footer. At least one
// screen tall, so the footer sits at the bottom even on a short page.
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-svh flex-col", className)}>
      <Header />
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <Footer />
    </div>
  );
}
