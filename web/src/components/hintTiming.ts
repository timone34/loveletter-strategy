// How every hint (components/Hint.tsx, and any shadcn Tooltip) times itself.
// Set once on the TooltipProvider in App.tsx.
//
// - Slow to appear: 400 ms of resting on something first, so hints don't flash
//   up while the mouse just crosses the page. (The browser's own title="" waits
//   about a second and can't be styled.)
// - Quick between hints: within 400 ms of one closing, the next opens at once
//   and without animation, so you can skim along a row of them.
// - Fast to go: it closes the moment the pointer leaves (no grace area to move
//   onto the hint, since hints hold no links or buttons), fading out in 75 ms.
// - Keyboard: it also opens on focus, and Escape closes it.
export const HINT_TIMING = {
  delayDuration: 400,
  skipDelayDuration: 400,
  disableHoverableContent: true,
} as const;
