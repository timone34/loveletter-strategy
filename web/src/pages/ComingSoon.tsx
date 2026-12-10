import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/Page";

// A page that's in the menu but not built yet (for now: Bots, the ladder), and
// with another eyebrow the page for an address that doesn't exist (App.tsx).
export default function ComingSoon({
  title,
  eyebrow = "Coming soon",
  children,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <Page>
      <main className="grid flex-1 place-content-center justify-items-center gap-4 px-8 py-16 text-center">
        <span className="text-tiny font-semibold tracking-widest text-muted-foreground uppercase">{eyebrow}</span>
        <h1 className="text-page font-bold tracking-tight">{title}</h1>
        <p className="max-w-[52ch] text-body text-muted-foreground">{children ?? "Nothing here yet."}</p>
        <Button asChild variant="outline" className="mt-2">
          <Link to="/">
            <ArrowLeft aria-hidden="true" />
            Back to the start
          </Link>
        </Button>
      </main>
    </Page>
  );
}
