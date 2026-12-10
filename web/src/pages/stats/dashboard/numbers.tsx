import { count, rateText } from "@/sims/format";
import type { Stats } from "@/sims/types";
import { useDim, type Row } from "./shared";

// Every number in one table: the "table view" behind the charts (All numbers).
export function NumbersTable({ rows, stats }: { rows: Row[]; stats: Stats }) {
  const dim = useDim(); // the highlighted line stays, the others fade
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-label tabular-nums [&_td]:text-right [&_td,&_th]:border-b [&_td,&_th]:px-3 [&_td,&_th]:py-2 [&_td,&_th]:whitespace-nowrap">
        <thead className="[&_th]:text-right [&_th]:text-tiny [&_th]:font-semibold [&_th]:text-muted-foreground [&_th:first-child]:text-left">
          <tr>
            <th />
            <th>Games</th>
            <th>Won</th>
            <th>Game win rate (95%)</th>
            <th>Rounds</th>
            <th>Won</th>
            <th>Round win rate (95%)</th>
            <th>Guards</th>
            <th>Guard accuracy (95%)</th>
            <th>Barons W / T / P / L</th>
          </tr>
        </thead>
        <tbody className="[&_th]:text-left [&_th]:font-medium">
          {rows.map(({ label, color, line }, i) => (
            <tr key={label} className="transition-opacity" style={{ opacity: dim(i) }}>
              <th scope="row">
                <span className="mr-2 inline-block size-2.5 rounded-full align-middle" style={{ background: color }} />
                {label}
              </th>
              <td>{count(line.games)}</td>
              <td>{count(line.gameWins)}</td>
              <td>{rateText(line.gameWinRate)}</td>
              <td>{count(line.rounds)}</td>
              <td>{count(line.roundWins)}</td>
              <td>{rateText(line.roundWinRate)}</td>
              <td>{count(line.guard.played)}</td>
              <td>{rateText(line.guard.accuracy)}</td>
              <td>{[line.baron.won, line.baron.tied, line.baron.protected, line.baron.lost].map(count).join(" / ")}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="text-muted-foreground [&_td,&_th]:border-b-0 [&_th]:text-left [&_th]:font-medium">
          <tr>
            <th scope="row">Total</th>
            <td>{count(stats.games)}</td>
            <td />
            <td />
            <td>{count(stats.rounds)}</td>
            <td colSpan={5} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
