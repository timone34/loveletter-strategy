import type { ReactElement, ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// A short explanation on hover or keyboard focus. Use it instead of the
// browser's title="" (slow, unstyled, invisible to touch and keyboard). Wraps
// one element that can hold a ref (a DOM element or a forwardRef component):
//
//   <Hint text="95% of turns took less than this"><th>p95</th></Hint>
//
// With no text it renders the element alone, so `text={cond ? "…" : undefined}`
// is fine. Timing (slow in, fast out, instant between hints) is set once in
// hintTiming.ts. Rules of thumb:
//   - a hint adds detail; anything you need to read the chart belongs on the
//     page itself (a panel's note, a legend, a label),
//   - one or two short sentences, no links or buttons (it can't be clicked),
//   - don't put it on a display: contents element (it has no box to point at).
export function Hint({
  text,
  children,
  side = "top",
}: {
  text?: ReactNode;
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}) {
  if (!text) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="max-w-80 text-label leading-snug text-pretty">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
