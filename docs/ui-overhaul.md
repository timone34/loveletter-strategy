# UI overhaul roadmap

**Status: done** (2026-12-10). Phases 1–4 merged in PRs up to #20, phases 5–7 in #23. Left of the
hand-written CSS: `index.css` (the tokens, ~440 lines) and the stats charts' `charts.css` (~280), down
from ~3,800 lines in 20 files. Next ideas are under "Later" at the end.

Goal: one consistent look across Home, Setup, Play/Watch, History and Stats, built from a small set of
shared components, with Tailwind CSS instead of ~3,800 lines of hand-written CSS in 20 files. Keep the
identity (paper, green, mono type, the felt table), but big changes are allowed where they help.

Status markers: `[ ]` todo, `[~]` in progress, `[x]` done.

---

## 0. Decisions

### 0.1 Move the npm project to the repo root? **No (recommended)**

`web/` holds `package.json`, `node_modules/`, `tsconfig*.json`, `eslint.config.js`, `vite.config.ts`
and `index.html`. Moving them to the root would:

- mix ~8 frontend config files and a 200 MB `node_modules/` into a repo that is Python first;
- make pytest, the Python type checker and VS Code's Python tooling crawl past `node_modules/`;
- gain nothing in features: shadcn, Tailwind and Vite all work in a subfolder (`components.json` simply
  lives in `web/`).

What a root move *would* give is one place to type the start command. We get that more cheaply with a
single `python dev.py` that starts uvicorn and Vite together (phase 6).

### 0.2 shadcn/ui + Tailwind? **Yes, done step by step (recommended)**

What they are:

- **Tailwind CSS** styles elements with small utility classes in the JSX
  (`className="rounded-lg border bg-card p-4"`) instead of a separate `.css` file per component. Colours,
  spacing and radii come from one theme, so pages can't drift apart.
- **shadcn/ui** isn't a dependency: its CLI copies the source of a component (Button, Select, Dialog...)
  into `web/src/components/ui/`. You own and edit that code. Underneath are Radix UI primitives, which
  handle keyboard navigation, focus and screen readers.

Why it fits this site:

- The site already has its own versions of what shadcn ships: `Segmented`, `Toggle`, the `<select>` in
  `BotTiles`, `.btn`/`.ghost-btn`/`.link-btn`/`.chip`/`.status` in `common.css`, `title=` tooltips, the
  theme button. Each is slightly different from page to page (e.g. on a Stats page the "First to 3" chip
  looks the same as the "Delete" button).
- Dark mode already works through CSS variables (`index.css` + `theme.ts`). shadcn themes the same way,
  so the existing tokens carry over almost one to one.
- Missing pieces come free: Dialog (round summary), Sheet (cheat sheet), AlertDialog (delete runs),
  Tooltip with keyboard hints, toasts (run finished, connection lost), Table, ScrollArea.

What it does *not* fix, and stays custom:

- The playing card (`Card.tsx`, container-query sizing), the felt table layout and the card flights
  (`motion/`) are bespoke. They move to Tailwind, but no shadcn component replaces them.
- The hand-written SVG charts stay. shadcn's chart component wraps Recharts; switching would risk the
  stats visuals for no gain. Only the panels around the charts change.

Approach: **no big-bang rewrite.** Tailwind and the old CSS can live side by side, so we convert one
page at a time and delete each `.css` file once its page no longer uses it. The site keeps working
after every step, so you can test any commit.

> Gotcha for later: Tailwind v4 puts its classes in CSS `@layer`s, and plain (unlayered) CSS always beats
> layered CSS. While a component still has an old class, that class wins over Tailwind utilities on the
> same element. So convert a component completely, then remove its old class.

---

### 0.3 Look: a mix of directions 01 and 05 (decided 2026-12-09)

Five landing-page directions were mocked up in Figma
([file](https://www.figma.com/design/vg8cnbd9v1Knf4Rt2Sv3XB)): 01 Sage & Paper, 02 Royal Court,
03 Confident, 04 Minimal, 05 Lab. The owner likes **01** (familiar: paper, greens, playing cards) and
**05** (the dev-tool feel: panels, a live chart and real LLN on the page, keyboard hints, density).
02, 03 and 04 are out.

What the mix takes from each:

- From **05 Lab**: the structure. Panels with thin borders instead of floating tiles, data on the page
  (a chart, the latest run, LLN lines), keyboard shortcuts shown as `Kbd` chips, a pill-shaped top nav,
  rounded-rectangle buttons, tighter density on data pages.
- From **01 Sage & Paper**: the warmth and the game. Paper-like surfaces, the playing cards as the
  hero, the "latest run" strip, earthy colours.
- **Fonts: Geist** everywhere (JetBrains Mono is gone), **Geist Mono** only for text that has to line
  up like code (LLN lines). Digits are tabular site-wide, so numbers still line up in tables.
- **Colours: "Moss"** (decided 2026-12-09): beige paper and a muted moss green, picked on `/styleguide`
  from four earthy candidates (Moss, Sage, Clay, Ink; the others are in commit a340b8a if ever wanted).
  The owner likes earthy palettes (whites/blacks, beiges, greens); 01's green was a touch too bright,
  05's mint is out.

Earthy tones and a dev-tool look go together fine: the "tool" feeling comes from structure (panels,
borders, density, mono for code, shortcuts), not from neon colours. A warm dark theme (a brown-black
background, bone/beige text, a muted sage accent) reads as a serious tool and stays earthy; the light
theme can stay paper and green.

## 1. Design questions (please answer; my recommendation is in **bold**)

Faithful but not timid: keep what makes the site recognisable (paper surfaces, green, monospace,
the felt), fix what's inconsistent, and be bolder where the current look is flat.

### Colour

**Q1. Overall palette direction?** **Decided (see 0.3): "Moss", earthy, less bright than 01's green, no mint.**
- A. Current olive/khaki, only made consistent.
- **B. "Sage & paper": keep the warm paper background, move the primary from khaki-olive to a clearer,
  deeper green, and use light green (your favourite) for highlights: active tab, selected seat,
  hover, focus ring, "your turn".** Today light green barely appears; this makes it the site's signature.
- C. "Royal court": deep green felt + wax-seal red + muted gold. Most themed, also the busiest.
- D. Neutral shadcn grey (zinc) with a green accent. Clean, but generic.

Starting values for B (to tune on screen):

| Token | Light | Dark | Use |
|---|---|---|---|
| background | `#f3f2ec` paper | `#121512` | page |
| card | `#fbfaf6` | `#1b1f1b` | panels, tiles |
| foreground | `#1f241f` | `#e6e8e1` | text |
| muted-foreground | `#626a60` | `#9aa295` | hints, labels |
| primary | `#3e5a3a` deep green | `#7fa872` | main buttons, links |
| accent | `#cfe5bf` light green | `#2c3d29` | active/selected/hover fills |
| ring | `#8fbf7a` | `#8fbf7a` | focus |
| border | `#dcd8cb` | `#2b302a` | lines |
| felt | `#355238` | `#26392a` | the table (stays green in both themes) |

**Q2. A second accent colour?** **Decided (2026-12-09): as recommended.** **Yes, a wax-seal red (`#b3413a`) used sparingly: favour tokens
(the hearts, now grey outlines), "eliminated", destructive buttons.** It's the "love letter" colour.
Alternative: green only.

**Q3. Seat/series colours (blue, orange, green, magenta)?** **Decided: as recommended.** **Keep them.** They're tested for contrast in
both themes and are the player identity on the table and in every chart. Only small tweaks if one
clashes with the new greens (the series green is the most likely candidate).

### Type

**Q4. Fonts?** **Decided: Geist + Geist Mono for LLN/code (see 0.3).** Was: everything JetBrains Mono.
- A. Keep JetBrains Mono everywhere.
- **B. JetBrains Mono for headings, numbers, labels, chips, LLN and the cards; a sans for paragraphs and
  descriptions (Geist Sans, or IBM Plex Sans).** Long text (home intro, bot descriptions, chart
  captions) reads much easier, and the mono still sets the tone.
- C. Switch both to a matched family: Geist + Geist Mono.
- D. Add a serif (e.g. Fraunces) for the hero and card names, for a "letter/court" feel. Can combine
  with B.

Also: **self-host the fonts via `@fontsource-variable/*` npm packages** instead of Google Fonts, so the
site works offline and doesn't flash a fallback font.

**Q5. Type scale?** **Decided: as recommended, plus 11px for caps labels and chart axes.** **A fixed scale (12 / 14 / 16 / 20 / 28 / 40 / 64 px) instead of today's many
one-off sizes (0.62rem, 0.72rem, 0.75rem, 0.78rem, ...).** Uppercase letter-spaced labels
("SEAT 1", "TABLE NAME") stay; they're a nice signature.

### Shape and components

**Q6. Buttons: pills or rounded rectangles?** **Decided: B.**
- A. Pills everywhere (current).
- **B. Rounded rectangles (8px) for buttons, pills only for chips/badges/status.** Then you can tell
  "a fact about this run" from "something you can click" at a glance.

**Q7. Radius and depth?** **Decided: as recommended (plus 8px for buttons, Q6).** **One radius scale (6 / 10 / 16 px, cards 16), borders over shadows, and a
shadow only on things that float (playing cards, dialogs, menus, the sticky "Sit down" bar).**

**Q8. Density?** **Decided: dense, and a Stats page that works like a dashboard** (the owner's ask).
Roomy stays for Home and Setup. Today both are equally roomy, which makes Stats long to scroll.
A dashboard here means: a row of key-number tiles on top (games, win rates with CI, rounds per game,
run time), the main charts side by side in a grid of panels instead of one long column, smaller type
for table cells and axis labels, and the details (per-card tables, performance) one click away in tabs
or collapsible sections rather than below the fold. History becomes a compact table in the same style.

### Layout and pages

**Q9. Navigation?** **Keep a top bar (4–5 pages don't need a sidebar), but make it a real nav: clear
active state, a "New" primary button, the theme as a Light/Dark/System menu, and room for a future
"Bots" page.**

**Q10. Play table?** It's built for fullscreen, but in a normal 1600×900 window the bottom seat is cut
off. **On `/play/table`, hide the site header and footer and give the table its own compact top bar
(name, score, toolbar), so it fits a 1080p window without fullscreen. Lighter seat panels (fewer nested
glass boxes) and a richer felt.**

**Q11. Card design?** Rule today: all cards look the same, only the LLN letter differs.
- A. Keep that.
- **B. Keep the big LLN letter as the hero (it ties in with the notation, nice for the video), and add a
  small original icon per card plus a colour band by value (low = cool, high = warm).** Easier to read
  a hand at a glance, in the game and on video.
- C. Fully illustrated cards. A big job; later, if ever.

**Q12. Home page?** **Keep the "pick a card" hero (it's the most distinctive screen), add a short
"latest run" or "ladder so far" strip under it once the Bots page exists.**

**Q13. Video/recording mode?** **Yes, later: a "presentation" toggle in Watch mode (bigger type, no
toolbar, 1920×1080 safe layout) for capturing footage.**

**Q14. Motion?** **Decided: as recommended.** **Keep `motion` for card flights. Add a few standard durations/easings as tokens, used by
hovers, dialogs and flights alike.** Respect `prefers-reduced-motion`.

---

## 2. Phases

Each phase ends with: `npm run build` and `npm run lint` pass, `pytest` passes (where the server is
touched), and Playwright screenshots of every page in light + dark at 1600×900 look right (compared with
the baseline from phase 1). You test, then we move on.

### Phase 1: Foundation, no visual change `[x]`
- [x] Baseline screenshots of every page (light/dark) to compare against later. They live in the
      gitignored `.playwright-mcp/baseline/` (local only).
- [x] Tailwind v4 (`tailwindcss`, `@tailwindcss/vite`), plugin in `vite.config.ts`.
- [x] `@/` import alias (`tsconfig.json` + `tsconfig.app.json` `paths`, `vite.config.ts` `resolve.alias`).
- [x] `shadcn init` (CLI 4.24, Radix, "nova" preset): `components.json` and `src/lib/utils.ts`
      (`cn()`, from shadcn's own `cn` package). The preset's Geist font and grey palette were left out:
      fonts and colours are phase 2.
- [x] Token bridge in `index.css`: an `@theme inline` block maps Tailwind/shadcn names onto our tokens
      (`bg-card` = `--surface`, `bg-primary` = `--primary-fill`, `border-border` = `--secondary`, ...).
      Our own token names are unchanged for now.
- [x] `dark:` variant follows `data-theme` (`theme.ts` and the no-flash script unchanged).
- [x] Legacy block in `index.css`: puts back three browser defaults that Tailwind's reset removes and
      the old CSS relies on (bold headings, link underline/colour, checkbox margins). Delete in phase 4.
- [x] Prettier + `prettier-plugin-tailwindcss` (`.prettierrc.json`, `npm run format -- <files>`).
      Existing files are not reformatted yet.
- [x] `web/README.md` rewritten: what each file does, how to style with Tailwind, how to add a component.

Result: every page is pixel-identical to the baseline in light and dark (Home, Setup in all three modes,
History, two Stats pages, the Watch table and cheat sheet), except the arrow buttons on Setup's "You"
seat, which are ~1.5px shorter (the reset removes the browser's button padding). They're rebuilt in
phase 4 anyway.

### Phase 2: Design tokens and the new look `[x]`
- [x] Fonts: Geist and Geist Mono, self-hosted from npm (`@fontsource-variable/*`, no more Google
      Fonts). `--font-display`/`--font-body` are Geist, `--font-code` is Geist Mono (Tailwind's
      `font-mono`); digits are tabular site-wide.
- [x] Palette, light + dark: "Moss" (see 0.3), now the tokens in `index.css`. Chosen on `/styleguide`
      from four candidates with a site-wide switcher; the switcher and the other candidates are gone
      (still in commit a340b8a). Charts, warnings and errors kept their colours.
- [x] Type scale, radii, shadows, motion tokens. All in `index.css`, nowhere else, and applied to every
      page's CSS (`font-size: var(--text-label)` etc.):
      - type: `--text-tiny/label/small/body/title/section/page/display` = 11/12/14/16/20/28/40/64 px
        (Tailwind `text-label`, ...; `text-xs/sm/base` follow label/small/body). Body text went from 17
        to 16px. One exception, the seats' "Discards" label on the table, stays below the scale until
        phase 5 (comment in `PlayerSeat.css`). Card faces keep their `cqw` sizes (they scale with the card).
      - corners: `--radius-sm/md/lg/xl` = 6/8/10/16 px; pills and circles unchanged; bits of 4px and
        under (bars, ticks) and the felt's 28px left as they are.
      - depth: `--shadow-float` for floating things; the faint drop shadows on flat panels (bot tiles,
        action log, cheat sheet, setup panel, stat cards) are gone. The table's own shadows wait for phase 5.
      - motion: `--motion-fast/base/slow` = 150/250/400 ms and `--motion-ease`; all zero under
        `prefers-reduced-motion`. Card flights keep their own timing (plan.ts, tied to the server's pace).
      Changing a size later is one line in `index.css`; `/styleguide` shows every token by name.
- [x] A hidden `/styleguide` page showing every token and component in both themes: the place to tune
      colours by eye, and a reference when building pages by hand. A light/dark switch, colours with
      their values, type, controls, panels, cards and felt. Added early for it: shadcn `Button`, `Badge`,
      `Card`, `Input`, `Label`, `Switch`, `Tabs`, `Toggle`/`ToggleGroup`, `Kbd`, `Separator`, still in
      shadcn's own shapes (phase 3 restyles them). Also new: felt tokens (`--felt-*`) for the Play table,
      `--card-*` tokens for the cards' paper in dark mode, `text-link`, and `--muted-mix`. The global
      base rules moved into `@layer base`, so Tailwind classes can override them.

### Phase 3: Shared components `[x]`
Add shadcn components and restyle them to the new look; replace the old ones:

| Today | Becomes |
|---|---|
| `.btn`, `.ghost-btn`, `.link-btn`, `.btn--primary/--danger` | `Button` (variants: default, outline, ghost, link, destructive; sizes) |
| `.chip`, `.status--*` | `Badge` (variants: outline, running, outdated, failed) |
| `Segmented`, mode switch, "By player / bot / seat" | `ToggleGroup` (settings) or `Tabs` (switches a view) |
| `Toggle` | `Switch` + `Label` |
| `Field` | shadcn `Field` / `Label` / `Input` |
| `<select>` in `BotTiles` | `Select` |
| `title=` tooltips | `Tooltip` (with `Kbd` for shortcuts on the table toolbar) |
| theme button | `DropdownMenu` (Light / Dark / System) |
| `.notice` | `Alert`; loading states `Skeleton` |
| stat tiles, chart panels, seat and bot tiles | `Card` |
| `Stepper` | stays ours, rebuilt from `Button` |
| `SectionTitle` | stays ours, restyled |
| (new) | `Dialog`, `AlertDialog`, `Sheet`, `ScrollArea`, `Table`, `Checkbox`, `Sonner` toasts |

`common.css` shrinks to nothing and is deleted at the end of phase 4.

Done (2026-12-10, branch `claude/ui-phase-3`):
- [x] Added `select`, `tooltip`, `dropdown-menu`, `alert`, `skeleton`, `dialog`, `alert-dialog`, `sheet`,
      `scroll-area`, `table`, `checkbox`, `sonner`. `TooltipProvider` and the `Toaster` sit in `App.tsx`;
      the Toaster follows our theme hook (no `next-themes`). Buttons are 8px (`rounded-md`), Cards have a
      border instead of shadcn's ring.
- [x] `Field`/`Segmented`/`Stepper`/`Toggle` rebuilt on `Label`/`ToggleGroup`/`Button`/`Switch` (same
      props, so no page had to change shape); `Field.css` deleted. `SectionTitle` on Tailwind.
- [x] New wrappers: `Notice` + `Loading` (Alert, Skeleton), `StatusBadge` (Badge), `Hint` (Tooltip).
- [x] Every `.btn`, `.ghost-btn`, `.link-btn`, `.chip`, `.status`, `.notice` replaced (Setup, History,
      Stats, dashboard, Play header); those classes are gone from `common.css` (only `.page` is left).
- [x] Setup: mode switch is `Tabs`, inputs are `Input`, bot versions are a `Select`, seat tags are `Badge`s.
- [x] History: `Checkbox` (with "some selected"), `Badge` + tooltip for "think time".
- [x] Theme button → `DropdownMenu` (Light / Dark / System); dashboard panels and tiles are `Card`s; panel
      notes, table headers and "Download LLN" use `Hint` instead of `title=`.
- [x] Table toolbar (pulled forward from phase 5 since `.btn` went away): shadcn `Button`s, speed as a
      `ToggleGroup`, every button a `Tooltip` with its `Kbd` shortcut.
- [x] `/styleguide` "Shared components": every wrapper and overlay live (Dialog, AlertDialog, Sheet with
      ScrollArea, DropdownMenu, Table + Checkbox, toast).
- Still to use (phase 4/5): `Table` + `AlertDialog` on History, `Sheet` for the cheat sheet, `Dialog` for
  the round summary.

### Phase 4: Pages, simplest first `[x]`
One commit (or a few) per page; delete the page's `.css` file when done.
- [x] Header + footer + page shell (new nav, Q9): `components/Page.tsx` wraps every page; the top bar has
      History (a pulsing dot while a run is going), Bots ("soon", `/bots` shows `ComingSoon`), "New" as the
      primary button and the theme menu. `Header.css` and `common.css` are deleted.
- [x] ComingSoon, Home (Q12): Home keeps the card fan (now dealt in, `animate-deal`) and gets a "latest
      run" strip (`components/MiniRates.tsx`, shared with History). `Home.css`, `ComingSoon.css` deleted.
      The phone layout of the fan (cards as rows) was dropped: the app is desktop-first.
- [x] Setup: `Field`, `BotTiles`, the summary bar, all Tailwind; `Setup.css` and `BotTiles.css` deleted.
- [x] History: `Table` with checkboxes, `AlertDialog` for deleting runs (`components/Confirm.tsx`, also on
      the Stats page), status `Badge`s, `components/PageHeader.tsx`.
- [x] Stats (`Results`, `Performance`, `parts.tsx`) as a dashboard (Q8): key-number tiles, a grid of
      chart panels (`Card`), details in `Tabs`; `charts.css` → Tailwind classes on the SVG wrappers.
      **Chart maths and SVG stay untouched.** Mock the layout first and agree on it before moving code.
      - [x] Mock v1 (tiles, overview grid, horizontal tabs): too close to the old page, replaced.
      - [~] Mock v2: `/stats/<id>/dashboard` (`pages/stats/dashboard/`, linked as "dashboard preview" from
        a run's Stats page). A sidebar with vertical tabs (Overview, Cards, Luck, Performance, All numbers),
        the standings as a legend that highlights a line in every chart, and the run's actions. Every stat
        got a form chosen for its question: verdict hero, win rate as difference from 25%, loss causes as
        stacked bars, Guard accuracy as a dumbbell against card counting, Priest follow-up as meters,
        Barons as one panel (outcomes, and the card kept beside it with its win rate), the card dealt as
        bars per card, card choices as one row per pair (usual choice first, sorted by the win gap after
        each choice), think time on a log strip. The verdict names a leader only when its interval is clear
        of every other line's; otherwise "too close to call" with the overlapping lines. Loss causes have their
        own colours (`--cause-*`: warm grey, slate, ochre) so no segment looks like a player. Owner liked the
        layout; first critical pass done. Every per-line chart and table follows the highlight
        (`charts/focus.ts`; the classic page provides none, so nothing fades there). Stats palette: the
        player colours are all mid-lightness, so every other chart colour is pale or dark and checked
        against all four with the dataviz validator (both themes): heat tables shade in warm ink
        (`--seq-*`), better/worse is slate/ochre (`--above-*`/`--below-*`, also Baron won/lost), bots'
        think time is `--think`. `--pos` is gone; `--neg` stays for the play table. Still old inside: the
        histograms.
      - [x] Done (2026-12-10, branch `claude/ui-phase-4`): the dashboard is the Stats page at `/stats/<id>`
        (old `/dashboard` links redirect). The classic `Results.tsx`, `Performance.tsx`, `parts.tsx`,
        `Stats.css` and the charts only they used (RateBars, BaronBars, LossTable, CardChoices, CardTables)
        are deleted; `Progress`, `NumbersTable` and `ByStep` moved into `dashboard/`. The run name is
        edited in the sidebar. `charts.css` stays, trimmed to what's inside the charts (SVG parts, tooltip,
        legends, heat tables): the chart files draw SVG by hand and name their parts, and the plan keeps
        chart maths and SVG as they are.
- [x] `cn` now knows our font sizes (`lib/utils.ts`): before, `text-label text-muted-foreground` lost the
      size (it took `text-label` for a colour), in shadcn components too.
- [x] The legacy preflight block in `index.css` is down to bold headings, for the Play table's CSS; it goes
      in phase 5.
- [x] Play table last (phase 5)

### Phase 5: Play / Watch table `[x]`
- [x] Own full-height layout without site chrome (Q10): a compact top bar (home link, table name, round,
      chips, toolbar, theme menu) and three columns (cheat sheet, felt, log). Fits 1920×1080 and 1600×900
      windows: the card sizes are CSS variables on the felt that shrink with the window height
      (`clamp()` on `100svh`), checked at 2560×1440, 1920×953 and 1600×773 (browser bars taken off).
      The seat panels and felt kept their look (the owner likes it), so no "lighter panels" redesign.
- [x] Toolbar → `ToggleGroup` + `Tooltip` + `Kbd` (done in phase 3); action log → `ScrollArea`
      (with a `viewportRef` added to `ui/scroll-area.tsx`, to follow new lines).
- [x] Cheat sheet and round summary **not** moved to `Sheet` / `Dialog` after all: both are modal
      overlays that would cover the table while the game runs (a round ends every ~20 s in Watch mode).
      The cheat sheet stays a column beside the felt (now with a shadcn `Switch`), the round summary
      stays in the box beside the deck. Both restyled with Tailwind.
      Later (owner, 2026-12-10: the box was "ugly and not necessary"): **no box at all**
      (`TableTalk.tsx`). The middle row of the felt says it in words left of the deck (prompts,
      round result, game over) and puts only clickable things right of it: the Guard guess as small
      cards, the showdown cards, the buttons. Targetable seats show their number key; the card you
      picked stays raised.
- [x] `Card.tsx` to Tailwind, keeping the container-query sizing (`@container`, sizes in `cqw`).
      Q11 decided by the owner (2026-12-10): no icon, but **a ribbon across the top-right corner in the
      card's own colour**, muted takes on the original game's card backgrounds (`--card-1..8` in
      `index.css`, shown in `/styleguide`). Decoration only; checked with the dataviz validator: every
      pair at least 16 apart to normal eyes, 8.4 with colour blindness. Not on Home's mode cards.
      Moved after testing (owner, 2026-12-10): it was thin, sat inside the card's border, and the
      top-right corner is what the next card covers in a hand or discard row. Now **a triangle in the
      bottom-left corner**, to the card's very edge, with a darker line along its long side (so the
      pale Princess still shows). Colours softened to fit Moss (owner: "a little dark"): nothing
      darker than OKLCH lightness .55, saturation at most .12, lightness and saturation searched
      per hue for the best separation (13.4 normal, 8.0 colour-blind).
- [x] Seats, deck pile, discard rows, the box beside the deck and the animation layer to Tailwind; every
      `.css` file of the table is gone. `FlightLayer`/`plan.ts` still work off `data-slot`; checked with
      two full Watch games (one with hands revealed) and a Play game driven by the keyboard, with a
      dev-only console warning for any flight whose slot isn't on the table: none. History browsing
      back/forward checked too.
- [x] Keyframes in `index.css` (`animate-blink`, `animate-beckon`, `animate-rise`), the felt and the
      seats' glass as `@utility`. This also fixed Home's deal-in animation, which never ran: its tokens
      sat in `:root`, where Tailwind doesn't look.
- [x] **Watch mode: the four bots in the four corners** (asked 2026-12-10). One seat per corner, clockwise
      from bottom left (seat 1), all the same size, the deck and the box in the middle row.
- [x] Seat numbers on the table: "Seat 2 · CardCounterV2" under each name, as on the Setup tiles.
- [x] Browser `title=""` hints replaced by `Hint` (timing in `components/hintTiming.ts`).
- [x] Two words on one seat at once ("Baron? Yes!", then "Rejected") now stack instead of overlapping.
- [x] The legacy bold-headings rule is gone from `index.css`; every heading sets its own weight.

### Phase 6: Project tidy-up `[x]`
- [x] `dev.py` at the root: starts uvicorn and Vite together (runs `npm install` the first time), one
      Ctrl+C stops both, and if one server stops the other is stopped too. `--reload` for the game server.
- [ ] ~~FastAPI serves `web/dist` in production~~: not wanted for now (owner, 2026-12-10).
- [x] README "Play in the browser", `web/README.md` and CLAUDE.md "Webapp" updated (Tailwind/shadcn
      conventions, the check on PRs, `dev.py`).
- [x] A GitHub Action (`.github/workflows/check.yml`) on every PR: `pytest`, then in `web/`
      `npm run format:check`, `lint` and `build` (the TypeScript type check). No Python type check yet.
- [x] Found while setting that up: a run said "done" a moment before its record and the lineup speeds were
      saved, so `test_simulations.py` failed about one run in three. `runs/history.py` now makes the
      outcome public only after saving.

### Phase 7: Polish `[x]`
- [x] Accessibility pass: focus rings, contrast in both themes, keyboard paths on Setup and History.
  Every Tab stop on Home, Setup, History, a Stats page and Replay shows focus (bot cards, tab
  panels and the chart segments were missing it). Contrast measured for every text/background
  token pair in both themes: all at least 4.5:1 (WCAG AA) after `--text-muted` went one step
  darker in light (#6c6a5d → #636156; it was 4.07 on `--accent-soft`).
- [x] `prefers-reduced-motion`: the motion tokens drop to 0 ms (already), the card flights skip
  themselves (already), and now every other CSS animation and transition too (`index.css`).
- [x] Toasts (`components/RunToasts.tsx`): "Run finished" / "Run failed" with an "Open stats"
  button, from any page except that run's own; "Can't reach the game server" once it stops
  answering (and gone when it's back). It polls the new, cheap `GET /api/simulations/active`.
  ~~Game ended~~: not a toast, the table itself already says it (and a toast over the felt
  would sit in the way of a recording).
- [x] Presentation mode for recording (Q13): **P** in Watch and Replay. Hides the header, the
  action log and the cheat sheet, makes the felt 16:9 and as big as the window allows, bigger
  cards, and type at 125%. A hint says "P to leave" for 2.5 s; Esc leaves too.
- [x] Added at the owner's request (2026-12-10): a **Replay** page (`/replay`,
  `web/src/pages/replay/`). Paste or type LLN, checked as you type (errors point at their line),
  then play it on the table move for move, from any round. LLN may be a *draft*: no [Score],
  [Dealer] or [Result], and it may stop mid-round ("The recording ends here"), so a hand-written
  scene ("a bot plays the Princess") needs only a deck and its moves. **Find a moment** searches a
  saved run's LLN for a move (presets or a regular expression) and opens that round.

### Later, not part of this overhaul
Bots page (the ladder), bots' reasoning while watching, accounts/online play. They'll be quick to build
once the components above exist.
