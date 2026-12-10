// Building blocks for the styleguide page: colour swatches, a small chart, the
// win-rate bars and a patch of felt.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FINALS, PLAYERS } from "./sample";

// ----- Section: a titled block of the page -----

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

// ----- Swatches: one square per token, with the value it has right now -----

export type Token = { name: string; use: string };

// Reads each token's current value from the page. `deps` changes when the
// theme does, so the values are read again.
export function Swatches({ tokens, deps }: { tokens: Token[]; deps: unknown[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!ref.current) return;
    const style = getComputedStyle(ref.current);
    setValues(Object.fromEntries(tokens.map((t) => [t.name, style.getPropertyValue(t.name).trim()])));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps is the caller's theme
  }, deps);

  return (
    <div ref={ref} className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
      {tokens.map((t) => (
        <div key={t.name} className="overflow-hidden rounded-xl border bg-card">
          <div className="h-16 border-b" style={{ background: `var(${t.name})` }} />
          <div className="flex flex-col gap-0.5 px-3 py-2">
            <span className="text-sm font-medium">{t.use}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {t.name} {values[t.name] ?? ""}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ----- MiniChart: four win-rate lines settling on the real final values (sample.ts) -----

function linePoints(final: number, seedStart: number, w: number, h: number) {
  let seed = seedStart;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280 - 0.5;
  };
  const lo = 16,
    hi = 36;
  const pts: string[] = [];
  for (let k = 0; k <= 60; k++) {
    const t = k / 60;
    const v = final + (25 - final) * (1 - t) ** 3 * 0.6 + rnd() * (9 * (1 - t) ** 2.2 + 0.25);
    pts.push(`${(t * w).toFixed(1)},${(h - ((v - lo) / (hi - lo)) * h).toFixed(1)}`);
  }
  return pts.join(" ");
}

export function MiniChart({ width = 360, height = 150 }: { width?: number; height?: number }) {
  const y25 = height - ((25 - 16) / 20) * height;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="max-w-full"
      aria-label="Win rate over the run"
    >
      <line x1={0} y1={y25} x2={width} y2={y25} stroke="var(--secondary)" strokeDasharray="4 4" />
      {FINALS.map((f, i) => (
        <polyline
          key={i}
          points={linePoints(f, 7 + i * 13, width, height)}
          fill="none"
          stroke={`var(--series-${i + 1})`}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

// ----- WinBars: the "latest run" bars (direction 01) -----

export function WinBars() {
  return (
    <div className="flex flex-col gap-2">
      {PLAYERS.map((p, i) => (
        <div key={p} className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-3 text-sm">
          <span>{p}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-border">
            <span
              className="block h-full rounded-full"
              style={{ width: `${(FINALS[i] / 40) * 100}%`, background: `var(--series-${i + 1})` }}
            />
          </span>
          <span className="text-right font-medium text-muted-foreground">{FINALS[i].toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

// ----- Felt: a patch of the Play table, same gradient as Play.css. Pass the gap and padding in className to change them. -----

export function Felt({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-2xl ${className || "gap-3 p-5"}`}
      style={{
        background:
          "radial-gradient(ellipse at 50% 42%, rgb(var(--felt-glow) / 36%), transparent 58%), radial-gradient(ellipse at 50% 45%, var(--felt-1) 0%, var(--felt-2) 78%)",
        boxShadow: "inset 0 0 0 2px rgb(0 0 0 / 18%), inset 0 0 40px rgb(0 0 0 / 30%)",
      }}
    >
      {children}
    </div>
  );
}
