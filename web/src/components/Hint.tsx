import type { ReactElement, ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// A short explanation on hover or keyboard focus, in place of the browser's
// title="" tooltip (which is slow, unstyled and invisible to touch). Wraps one
// element: <Hint text="95% of turns took less than this"><th>p95</th></Hint>.
// With no text it renders the element alone.
export function Hint({ text, children, side }: { text?: ReactNode; children: ReactElement; side?: "top" | "bottom" }) {
  if (!text) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="max-w-80 text-pretty">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
