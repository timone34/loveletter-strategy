import { Hint } from "@/components/Hint";
import { count } from "@/sims/format";
import { CardBars } from "./cardbars";
import { Caps } from "./parts";
import { CARD_NAMES, pc, useDim, wilson, type Row } from "./shared";

// Everything about the Baron in one panel, split into what the bot decides and
// what comes of it:
//   - left, the outcomes: how often a Baron won, tied or lost its comparison
//     (of the Barons that compared hands), and how often it hit a Handmaid;
//   - right, the decision: which card it kept beside the Baron (bars, as a
//     share of its Barons), with the win rate of a comparison with each card
//     under it. A comparison is mostly decided by the card kept (a Guard never
//     wins, a Princess always does), so keeping high cards is the skill.
// The counts are baron and baronByCard of stats/tally.py; only the shares are
// worked out here.

const MIN_N = 20; // Barons with a card, for its win rate

export function BaronPanel({ rows }: { rows: Row[] }) {
  const dim = useDim();
  return (
    <div className="grid gap-x-10 gap-y-6 2xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <Caps>Outcomes</Caps>
        <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,auto)] items-center gap-x-4 gap-y-1.5 text-small tabular-nums">
          <span />
          <span className="text-right text-tiny text-muted-foreground">Won</span>
          <span className="text-right text-tiny text-muted-foreground">Tied</span>
          <span className="text-right text-tiny text-muted-foreground">Lost</span>
          <span className="text-right text-tiny text-muted-foreground">Handmaid</span>
          {rows.map((row, i) => {
            const b = row.line.baron;
            const compared = b.won + b.tied + b.lost;
            const won = wilson(b.won, compared);
            return (
              <div key={row.label} className="contents" style={{ opacity: dim(i) }}>
                <span className="flex min-w-0 items-center gap-2 border-t py-1.5" style={{ opacity: dim(i) }}>
                  <span className="size-2.5 flex-none rounded-full" style={{ background: row.color }} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="font-medium [overflow-wrap:anywhere]">{row.label}</span>
                    <span className="text-tiny text-muted-foreground">{count(b.played)} Barons</span>
                  </span>
                </span>
                <Hint text={won ? `95% interval ${pc(won.lo)} – ${pc(won.hi)}` : undefined}>
                  <span className="border-t py-1.5 text-right font-semibold" style={{ opacity: dim(i) }}>
                    {compared ? pc(b.won / compared) : "–"}
                  </span>
                </Hint>
                <span className="border-t py-1.5 text-right" style={{ opacity: dim(i) }}>
                  {compared ? pc(b.tied / compared) : "–"}
                </span>
                <span className="border-t py-1.5 text-right" style={{ opacity: dim(i) }}>
                  {compared ? pc(b.lost / compared) : "–"}
                </span>
                <span className="border-t py-1.5 text-right text-muted-foreground" style={{ opacity: dim(i) }}>
                  {b.played ? pc(b.protected / b.played) : "–"}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-tiny text-muted-foreground">
          Won, tied and lost: of the Barons that compared hands. Handmaid: of all Barons played, the ones that hit a
          protected player and compared nothing.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Caps>The card kept beside it</Caps>
        <CardBars
          what="share of the Barons played with this card kept"
          series={rows.map((r) => {
            const total = r.line.baron.played;
            return {
              label: r.label,
              color: r.color,
              values: Object.fromEntries(
                CARD_NAMES.map((card) => {
                  const o = r.line.baronByCard[card];
                  const n = o ? o.won + o.tied + o.lost + o.protected : 0;
                  return [
                    card,
                    total ? { p: n / total, detail: `${r.label}: ${count(n)} of ${count(total)} Barons` } : null,
                  ];
                }),
              ),
            };
          })}
          footer={rows.map((r) => ({
            label: rows.length > 1 ? `Won · ${r.label}` : "Won with it",
            color: rows.length > 1 ? r.color : undefined,
            cells: Object.fromEntries(
              CARD_NAMES.map((card) => {
                const o = r.line.baronByCard[card];
                const n = o ? o.won + o.tied + o.lost : 0;
                return [
                  card,
                  n >= MIN_N ? (
                    <Hint text={`${count(o!.won)} of ${count(n)} compared`}>
                      <span>{pc(o!.won / n, 0)}</span>
                    </Hint>
                  ) : null,
                ];
              }),
            ),
          }))}
        />
      </div>
    </div>
  );
}
