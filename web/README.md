# Frontend (`web/`)

React + TypeScript, built with Vite, styled with Tailwind CSS v4 and shadcn/ui components.
The UI overhaul that brought this in is in [docs/ui-overhaul.md](../docs/ui-overhaul.md). Every page is on
Tailwind now; the only `.css` files left are `src/index.css` (tokens, keyframes, the felt) and
`src/pages/stats/charts/charts.css` (the inside of the hand-drawn SVG charts).

## Running

```sh
npm install        # once
npm run dev        # http://localhost:5173, with the game server on port 8000 (see the root README)
npm run build      # type-check + production build into dist/
npm run lint       # ESLint
npm run format -- src/some/File.tsx   # Prettier on the files you name
npm run format:check                  # is everything in src/ formatted?
```

Every pull request runs `format:check`, `lint` and `build` (plus the Python tests and `pyright`) on GitHub
(`.github/workflows/check.yml`); run them before pushing to avoid a red cross. From the project root,
`python dev.py` starts this dev server together with the game server.

## Where things are

| Path                 | What it is                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.html`         | The page shell. Its inline script sets the light/dark theme before React starts, so the page never flashes.                                                        |
| `vite.config.ts`     | Vite plugins (React, Tailwind), the `@/` alias, and the proxy that forwards `/api` and `/ws` to the game server.                                                   |
| `components.json`    | Settings for the shadcn CLI: where it puts components (`src/components/ui`), which CSS file holds the theme.                                                       |
| `.prettierrc.json`   | Code formatting. `prettier-plugin-tailwindcss` also sorts the classes in `className`, so long class lists read the same everywhere.                                |
| `src/index.css`      | **All colours and global styles.** The tokens (`--text`, `--surface`, ...) for light and dark, then an `@theme` block that maps them to Tailwind/shadcn names.     |
| `src/theme.ts`       | The light/dark/system switch (sets `data-theme` on `<html>`).                                                                                                      |
| `src/lib/utils.ts`   | `cn()`: joins class names and resolves Tailwind conflicts (`cn("p-2", big && "p-4")` gives `p-4`).                                                                 |
| `src/components/`    | Our shared components (`Card`, `Field`, `Header`, ...).                                                                                                            |
| `src/components/ui/` | shadcn components, added with the CLI. They're our code now: edit them freely.                                                                                     |
| `src/pages/`         | One folder per page: `home`, `setup`, `play`, `stats`, and `styleguide` (`/styleguide`, not in the menu: every colour, the type, and the components in one place). |
| `src/sims/`          | Talking to the server about simulation runs: API calls, types, formatting.                                                                                         |

## Styling with Tailwind

Write the classes in the JSX instead of in a `.css` file:

```tsx
<div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">...</div>
```

- Colours come from the theme, so use `bg-card`, `text-foreground`, `text-muted-foreground`,
  `bg-primary text-primary-foreground`, `border-border`, `bg-chart-1` (player 1) and so on, never a hex
  value. They switch with the dark theme automatically. The full list is the `@theme inline` block in
  `src/index.css`.
- `dark:` works (`dark:bg-black`), but you rarely need it: the tokens already change with the theme.
- Our token names and shadcn's differ in a few places: our `--primary` is green _text_ (Tailwind:
  `text-link`), Tailwind's `primary` is the _button fill_ (`--primary-fill`); our `--secondary` is a
  border colour, Tailwind's `secondary` is a soft fill. Phase 2 of the overhaul cleans this up.
- `bg-muted` (hover and selected fills) is mixed from the page and border colours: `--muted-mix` in
  `index.css` says how far, and it's stronger in dark mode, where the colours sit closer together.
- Sizes are tokens too: type (`text-label`, `text-title`, ... or `var(--text-label)` in a `.css` file),
  corners (`rounded-md`, `var(--radius-md)`), `var(--shadow-float)` and motion (`var(--motion-fast)`,
  `var(--motion-ease)`). Use those instead of numbers, so one change in `index.css` reaches every page.
- To try something by eye, open `/styleguide`: it shows every token with its value, in light and dark.
- No new `.css` files. Something that's clearer in CSS than in classes (keyframes, a many-layered
  background) goes in `index.css`: an animation as `--animate-x` in its `@theme` block (gives the
  `animate-x` class), a bundle of styles as an `@utility` (like `felt`, the Play table's cloth).
- Plain `.css` files win over Tailwind classes on the same element (Tailwind lives in a CSS `@layer`).

## Adding a shadcn component

```sh
npx shadcn@latest add button        # or dialog, select, tooltip, ...
```

This writes `src/components/ui/button.tsx` and installs what it needs. Then:

- Check `git diff src/index.css`: some components add CSS variables of their own. Map them onto our tokens
  instead of keeping shadcn's grey defaults.
- The CLI imports `cn` from `@/lib/utils` (our copy, which knows the `text-label`-style sizes). If a
  component says `from "cn"`, point it at `@/lib/utils`, or `text-label text-muted-foreground` loses its size.
- Import it with the alias: `import { Button } from "@/components/ui/button";`
- If the CLI asks to overwrite a file we already have (often `button.tsx`), say no: ours carries our
  tweaks (8px corners, borders instead of rings).
- Wrapping a Radix item in a `Tooltip` (`TooltipTrigger asChild`) replaces its `data-state`, so style a
  toggle that has a tooltip by `aria-checked:` / `aria-pressed:`, not `data-[state=on]:`.

## Our shared components (`src/components/`)

Small wrappers so the pages say _what_ they want, not how it's styled. Each is built from the shadcn
parts above and documented at the top of its file; `/styleguide` shows them all, live.

| Component                                 | Use it for                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------- |
| `Field`, `Segmented`, `Stepper`, `Toggle` | A settings row: label + control + hint; pick-one buttons; − n +; a labelled switch. |
| `SectionTitle`                            | "01 Seats · note · [action]" headings on the Setup page.                            |
| `Notice`, `Loading`                       | A message in place of content (info or error); grey placeholders while loading.     |
| `StatusBadge`                             | A run's state: queued, running, done, outdated, failed.                             |
| `Hint`                                    | A tooltip on any one element; never use `title=""`. Timing: `hintTiming.ts`.        |
| `Header`, `Footer`                        | The site's top bar (with the theme menu) and footer.                                |
