import type { CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/Card";
import type { ModeCardId } from "@/components/cardData";
import { MiniRates } from "@/components/MiniRates";
import { Page } from "@/components/Page";
import { StatusBadge } from "@/components/StatusBadge";
import { useRuns } from "@/sims/api";
import { count, lineupText, when } from "@/sims/format";
import type { RunRecord } from "@/sims/types";

const MODES: ModeCardId[] = ["play", "simulate", "stats"];

// The start page: the pitch on the left, three playing cards to pick a mode
// from on the right, and the latest simulation underneath.
export default function Home() {
  const navigate = useNavigate();
  const { runs } = useRuns();
  const latest = runs?.[0];

  return (
    <Page>
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center gap-12 overflow-x-clip px-[clamp(20px,5vw,64px)] pt-4 pb-12">
        <div className="grid items-center gap-[clamp(2rem,5vw,4rem)] min-[900px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h1 className="max-w-[13ch] text-[clamp(2.5rem,5.4vw,var(--text-display))] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
              Find the perfect game of Love Letter.
            </h1>
            <p className="mt-6 max-w-[46ch] text-title">
              Love Letter is a four-player game of hidden hands and educated guesses. This is a workbench for one
              question: what does perfect play look like? Play against bots you wrote, simulate thousands of games, and
              compare strategies by the numbers.
            </p>
            <p className="mt-5 text-body text-muted-foreground">Pick a card to begin.</p>
          </div>

          {/* the fan: card i is turned (i-1)·7.5° and dropped (i-1)²·20px, around a point below the cards */}
          <div className="flex items-end justify-center py-8 [--w:clamp(160px,17vw,230px)] min-[900px]:ml-[clamp(2rem,4vw,4rem)]">
            {MODES.map((id, i) => (
              <button
                key={id}
                type="button"
                aria-label={{ play: "Play", simulate: "Simulate", stats: "Stats" }[id]}
                onClick={() => navigate(`/${id}`)}
                style={{ "--i": i, animationDelay: `${i * 110 + 150}ms` } as CSSProperties}
                className="relative -mx-[calc(var(--w)*0.06)] block aspect-[7/12] w-(--w) shrink-0 origin-[50%_120%] translate-y-(--y) rotate-(--r) rounded-[calc(var(--w)*0.05)] transition-[translate,rotate,scale,box-shadow] duration-(--motion-base) ease-(--motion-ease) [--r:calc((var(--i)-1)*7.5deg)] [--y:calc((var(--i)-1)*(var(--i)-1)*20px)] hover:z-2 hover:translate-y-[calc(var(--y)-18px)] hover:scale-105 hover:shadow-[0_30px_40px_-18px_rgb(var(--shadow)/0.5)] focus-visible:z-2 focus-visible:translate-y-[calc(var(--y)-18px)] focus-visible:scale-105 active:translate-y-[calc(var(--y)-10px)] active:scale-[0.985] motion-safe:animate-deal"
              >
                <Card id={id} width="var(--w)" />
              </button>
            ))}
          </div>
        </div>

        {latest && <LatestRun run={latest} />}
      </main>
    </Page>
  );
}

// One strip under the hero: the newest simulation, how it went, a way in.
function LatestRun({ run }: { run: RunRecord }) {
  return (
    <section className="grid items-center gap-x-10 gap-y-4 rounded-xl border bg-card px-6 py-5 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)_auto]">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <span className="text-tiny font-semibold tracking-widest text-muted-foreground uppercase">Latest run</span>
          {run.status !== "done" && <StatusBadge status={run.status} />}
        </div>
        <Link to={`/stats/${run.id}`} className="mt-1 block truncate text-title font-semibold hover:underline">
          {run.config.name}
        </Link>
        <p className="line-clamp-2 text-small text-muted-foreground">
          {run.config.name !== lineupText(run) && `${lineupText(run)} · `}
          {count(run.config.games)} games · {when(run.createdAt)}
        </p>
      </div>
      <MiniRates run={run} />
      <Button asChild variant="outline">
        <Link to={`/stats/${run.id}`}>
          Open stats <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </section>
  );
}
