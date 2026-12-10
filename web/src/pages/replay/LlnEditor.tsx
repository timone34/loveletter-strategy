import { useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { LINE } from "./lines";

// A plain textarea for LLN with line numbers beside it. The line with the
// current error (from the server's check) is marked in red in both, so a
// message like "line 12: ..." is easy to find. Lines never wrap, so line N of
// the text is always row N of the gutter.

type Props = {
  value: string;
  onChange: (text: string) => void;
  errorLine: number | null;
  placeholder?: string;
  className?: string;
  areaRef?: RefObject<HTMLTextAreaElement | null>; // the textarea, e.g. for focusLine() (lines.ts)
};

export function LlnEditor({ value, onChange, errorLine, placeholder, className, areaRef }: Props) {
  const [scroll, setScroll] = useState(0);
  const lines = Math.max(1, value.split("\n").length);

  return (
    <div
      className={cn(
        "relative flex min-h-0 overflow-hidden rounded-lg border bg-(--surface) font-mono text-label leading-5",
        "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        className,
      )}
    >
      {/* the gutter moves with the text: it's offset by the textarea's scroll */}
      <div
        aria-hidden="true"
        className="w-12 flex-none overflow-hidden border-r bg-muted/50 py-3 text-right select-none"
      >
        <div style={{ transform: `translateY(${-scroll}px)` }}>
          {Array.from({ length: lines }, (_, i) => (
            <div
              key={i}
              className={cn(
                "h-5 pr-2.5 text-muted-foreground tabular-nums",
                i + 1 === errorLine && "bg-destructive/15 font-semibold text-destructive",
              )}
            >
              {i + 1}
            </div>
          ))}
        </div>
      </div>

      <div className="relative min-w-0 flex-1">
        {errorLine !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bg-destructive/10"
            style={{ top: 12 + (errorLine - 1) * LINE - scroll, height: LINE }}
          />
        )}
        <textarea
          ref={areaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
          spellCheck={false}
          wrap="off"
          placeholder={placeholder}
          aria-label="LLN"
          aria-invalid={errorLine !== null || undefined}
          className="absolute inset-0 resize-none overflow-auto bg-transparent px-3 py-3 whitespace-pre outline-none placeholder:text-muted-foreground"
        />
      </div>
    </div>
  );
}
