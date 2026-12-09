// Candidate colour palettes, for choosing the site's colours (UI overhaul,
// phase 2). TEMPORARY: once a palette is picked, its values move into
// index.css and this file, palettes.css and the switcher on /styleguide go.
//
// A palette is the data-palette attribute on <html> (the whole site) or on any
// element (the "Compare all" previews on /styleguide). palettes.css swaps the
// colour tokens for each one, in light and dark. "current" means no attribute:
// the tokens in index.css. The choice is kept in localStorage, and index.html
// applies it before the first paint, like the theme.

import { useEffect, useState } from "react";

export type PaletteId = "current" | "moss" | "sage" | "clay" | "ink";

export const PALETTES: { id: PaletteId; name: string; note: string }[] = [
  { id: "current", name: "Current", note: "Today's olive and khaki, for comparison." },
  { id: "moss", name: "Moss", note: "Beige paper and a muted moss green. Closest to today, a little earthier." },
  { id: "sage", name: "Sage", note: "Bone white and a soft grey-green. The lightest and calmest." },
  { id: "clay", name: "Clay", note: "Warm sand and olive. The warmest, with a brown-black dark theme." },
  { id: "ink", name: "Ink", note: "Near-white, near-black and a deep forest green. The most 'tool'." },
];

const KEY = "palette"; // same key as the script in index.html

function savedPalette(): PaletteId {
  try {
    const v = localStorage.getItem(KEY);
    if (PALETTES.some((p) => p.id === v)) return v as PaletteId;
  } catch {
    // storage blocked: use the current palette
  }
  return "current";
}

export function usePalette(): { palette: PaletteId; setPalette: (p: PaletteId) => void } {
  const [palette, setPaletteState] = useState<PaletteId>(savedPalette);

  useEffect(() => {
    const root = document.documentElement;
    if (palette === "current") delete root.dataset.palette;
    else root.dataset.palette = palette;
  }, [palette]);

  const setPalette = (p: PaletteId) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {
      // storage blocked: the palette still switches, it just isn't remembered
    }
    setPaletteState(p);
  };

  return { palette, setPalette };
}
