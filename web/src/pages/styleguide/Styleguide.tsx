// /styleguide: every colour token and the building blocks of the new look, in
// one place, in light and dark. Not linked from the menu; it's the workbench
// and reference for the UI overhaul (docs/ui-overhaul.md): tune tokens in
// index.css and check them here by eye.

import { Card as PlayingCard } from "@/components/Card";
import type { CardId } from "@/components/cardData";
import { Page } from "@/components/Page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useTheme, type Theme } from "@/theme";
import { ComponentsDemo } from "./components";
import { Felt, MiniChart, Section, Swatches, WinBars, type Token } from "./parts";
import { FINALS, PLAYERS } from "./sample";

const CORE: Token[] = [
  { name: "--background", use: "Page" },
  { name: "--surface", use: "Panels, card faces" },
  { name: "--text", use: "Text" },
  { name: "--text-muted", use: "Muted text" },
  { name: "--secondary", use: "Lines, borders" },
  { name: "--primary", use: "Green for text" },
  { name: "--primary-fill", use: "Green for buttons" },
  { name: "--on-primary", use: "Text on green" },
  { name: "--accent", use: "Mid-tone: card art" },
  { name: "--accent-soft", use: "Pale fill: selected" },
  { name: "--felt-1", use: "Felt, centre" },
  { name: "--felt-2", use: "Felt, edge" },
];

const FIXED: Token[] = [
  { name: "--series-1", use: "Player 1" },
  { name: "--series-2", use: "Player 2" },
  { name: "--series-3", use: "Player 3" },
  { name: "--series-4", use: "Player 4" },
  ...["Guard", "Priest", "Baron", "Handmaid", "Prince", "King", "Countess", "Princess"].map((card, i) => ({
    name: `--card-${i + 1}`,
    use: `${card} ribbon`,
  })),
  { name: "--warn-bg", use: "Warning" },
  { name: "--error-text", use: "Error" },
];

// The type scale (index.css, --text-*): each row is rendered with its token,
// so changing a token there changes it here and on every page.
const TYPE = [
  { token: "display", px: 64, weight: 700, use: "Home hero", text: "Find the perfect game." },
  { token: "page", px: 40, weight: 650, use: "Page titles", text: "2× PriestKnowledge vs 2× NoPrincess" },
  { token: "section", px: 28, weight: 600, use: "Sections, big numbers", text: "Win rate over the run · 29.2%" },
  { token: "title", px: 20, weight: 600, use: "Panel titles, lead text", text: "Simulate" },
  {
    token: "body",
    px: 16,
    weight: 400,
    use: "Body text",
    text: "Love Letter is a four-player game of hidden hands and educated guesses.",
  },
  {
    token: "small",
    px: 14,
    weight: 400,
    use: "Secondary text, inputs",
    text: "Lines show the 95% interval; the vertical line is a fair 1 in 4.",
  },
  {
    token: "label",
    px: 12,
    weight: 500,
    use: "Chips, hints, table cells",
    text: "First to 3 · 5,000 games · seed 0f4c1e",
  },
  { token: "tiny", px: 11, weight: 600, use: "Caps labels, chart axes", text: "ROUNDS PER GAME", caps: true },
];

const RADII = [
  { token: "sm", px: 6, use: "Keys, tags" },
  { token: "md", px: 8, use: "Buttons, inputs" },
  { token: "lg", px: 10, use: "Small panels, rows" },
  { token: "xl", px: 16, use: "Cards, panels" },
];

const MOTION = [
  { token: "fast", ms: 150, use: "Hovers, colours" },
  { token: "base", ms: 250, use: "Panels, toggles" },
  { token: "slow", ms: 400, use: "Bars filling up" },
];

const LLN = [
  "[Round: 1]  [Deck: CBpBQgpgggHPgPKH]",
  "1. g1:H p2 g1:Q# -",
  "2. g3:H g2:B# H -",
  "3. - p4* g3:K -",
  "4. - P3 B3<# -",
];

export default function Styleguide() {
  const { theme, setChoice } = useTheme();
  const deps = [theme];

  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-8 pb-16">
        {/* the controls stay on screen while scrolling */}
        <div className="sticky top-0 z-10 -mx-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-b bg-background/90 px-8 py-4 backdrop-blur">
          <div className="mr-auto">
            <h1 className="text-2xl font-semibold tracking-tight">Styleguide</h1>
            <p className="text-sm text-muted-foreground">
              The Moss palette, Geist, and the components built on them. Every value lives in index.css.
            </p>
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            value={theme}
            onValueChange={(v) => v && setChoice(v as Theme)}
            aria-label="Theme"
          >
            <ToggleGroupItem value="light">Light</ToggleGroupItem>
            <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-12">
          <Section title="Colours" note="The colour tokens, with their values in the current theme.">
            <Swatches tokens={CORE} deps={deps} />
          </Section>

          <Section title="Fixed colours" note="Players and cards keep their colours everywhere, whatever the palette.">
            <Swatches tokens={FIXED} deps={deps} />
          </Section>

          <Section title="Type" note="Geist; Geist Mono only for LLN. Change a size in index.css (--text-…).">
            <div className="flex flex-col divide-y rounded-xl border bg-card">
              {TYPE.map((t) => (
                <div key={t.token} className="grid grid-cols-[11rem_1fr] items-baseline gap-6 px-6 py-4">
                  <span className="flex flex-col">
                    <span className="font-mono text-label">
                      --text-{t.token} · {t.px}px
                    </span>
                    <span className="text-label text-muted-foreground">{t.use}</span>
                  </span>
                  <span
                    className={`truncate ${t.caps ? "tracking-[0.08em] uppercase" : "tracking-tight"}`}
                    style={{ fontSize: `var(--text-${t.token})`, fontWeight: t.weight, lineHeight: 1.15 }}
                  >
                    {t.text}
                  </span>
                </div>
              ))}
              <div className="grid grid-cols-[11rem_1fr] items-baseline gap-6 px-6 py-4">
                <span className="flex flex-col">
                  <span className="font-mono text-label">--font-code</span>
                  <span className="text-label text-muted-foreground">LLN lines</span>
                </span>
                <span className="font-mono text-label">1. g1:H p2 g1:Q# -</span>
              </div>
            </div>
          </Section>

          <Section title="Corners, depth, motion" note="Borders, not shadows; only floating things get one.">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                <span className="text-label font-medium text-muted-foreground">Corners (--radius-…)</span>
                <div className="grid grid-cols-4 gap-3">
                  {RADII.map((r) => (
                    <div key={r.token} className="flex flex-col items-center gap-2 text-center">
                      <div
                        className="size-14 border-2 border-primary bg-accent"
                        style={{ borderRadius: `var(--radius-${r.token})` }}
                      />
                      <span className="font-mono text-label">
                        {r.token} · {r.px}
                      </span>
                      <span className="text-tiny text-muted-foreground">{r.use}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                <span className="text-label font-medium text-muted-foreground">Depth (--shadow-float)</span>
                <div className="flex flex-1 items-center justify-around gap-4">
                  <div className="flex h-20 w-28 items-center justify-center rounded-xl border bg-card text-label">
                    Panel: border
                  </div>
                  <div
                    className="flex h-20 w-28 items-center justify-center rounded-xl bg-card text-label"
                    style={{ boxShadow: "var(--shadow-float)" }}
                  >
                    Floats: shadow
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                <span className="text-label font-medium text-muted-foreground">Motion (--motion-…): hover a row</span>
                {MOTION.map((m) => (
                  <div key={m.token} className="group flex items-center gap-3">
                    <span className="w-24 font-mono text-label">
                      {m.token} · {m.ms}
                    </span>
                    <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="absolute inset-y-0 left-0 w-0 rounded-full bg-primary group-hover:w-full"
                        style={{ transition: `width var(--motion-${m.token}) var(--motion-ease)` }}
                      />
                    </span>
                    <span className="w-28 text-tiny text-muted-foreground">{m.use}</span>
                  </div>
                ))}
              </div>
            </div>
          </Section>

          <Section
            title="Controls"
            note="shadcn components on our tokens: buttons are 8px rectangles, pills are facts."
          >
            <div className="grid gap-6 rounded-2xl border bg-card p-6 lg:grid-cols-2">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button>Sit down at the table</Button>
                  <Button variant="outline">Run a simulation</Button>
                  <Button variant="secondary">Edit &amp; run</Button>
                  <Button variant="ghost">Cancel</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="destructive">Delete 3 runs</Button>
                  <Button variant="link">Open stats</Button>
                  <Button size="sm">Small</Button>
                  <Button size="lg">Large</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Running</Badge>
                  <Badge variant="secondary">First to 3</Badge>
                  <Badge variant="outline">Seed · 0f4c1e</Badge>
                  <Badge variant="destructive">Failed</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <Kbd>N</Kbd> new game <Kbd>Space</Kbd> pause <Kbd>←</Kbd>
                  <Kbd>→</Kbd> step through turns
                </div>
              </div>
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="sg-name">Table name</Label>
                  <Input id="sg-name" defaultValue="The Royal Court" />
                </div>
                <div className="flex items-center gap-3">
                  <Switch id="sg-time" defaultChecked />
                  <Label htmlFor="sg-time">Measure think time</Label>
                </div>
                <ToggleGroup type="single" variant="outline" defaultValue="normal" aria-label="Speed">
                  <ToggleGroupItem value="slow">Slow</ToggleGroupItem>
                  <ToggleGroupItem value="normal">Normal</ToggleGroupItem>
                  <ToggleGroupItem value="fast">Fast</ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </Section>

          <Section
            title="Shared components"
            note="Our wrappers (Field, Segmented, Stepper, Toggle, SectionTitle, Notice, StatusBadge) and the overlays."
          >
            <ComponentsDemo />
          </Section>

          <Section title="Panels" note="The 05 'Lab' structure with the 01 strip.">
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Win rate over the run</CardTitle>
                  <CardDescription>2× PriestKnowledge vs 2× NoPrincess</CardDescription>
                  <CardAction>
                    <Badge variant="secondary">5,000 games</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center gap-6">
                    <MiniChart />
                    <div className="flex flex-col gap-3">
                      {PLAYERS.map((p, i) => (
                        <div key={p} className="flex items-center gap-2">
                          <span className="size-2 rounded-full" style={{ background: `var(--series-${i + 1})` }} />
                          <span className="font-semibold">{FINALS[i].toFixed(1)}%</span>
                          <span className="text-sm text-muted-foreground">{p}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border bg-background px-4 py-3 font-mono text-xs leading-relaxed">
                    {LLN.map((l, i) => (
                      <div key={i} className={i === 0 ? "text-muted-foreground" : ""}>
                        {l}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <div className="flex flex-col gap-6">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    ["Games simulated", "5,000"],
                    ["Rounds played", "29,121"],
                    ["Rounds per game", "5.82"],
                    ["Tied rounds", "44"],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl border bg-card p-4">
                      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{k}</div>
                      <div className="mt-1 text-2xl font-semibold">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border bg-card p-5">
                  <div className="mb-3 flex items-baseline justify-between">
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Latest run
                    </span>
                    <Button variant="link" size="sm" className="h-auto p-0">
                      Open stats →
                    </Button>
                  </div>
                  <WinBars />
                </div>
              </div>
            </div>
          </Section>

          <Section title="Cards and felt" note="The playing cards on the page and on the Play table.">
            <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
              <div className="flex items-start gap-4">
                {(["play", "simulate", "stats"] as CardId[]).map((c) => (
                  <PlayingCard key={c} id={c} width="150px" />
                ))}
              </div>
              <Felt className="min-h-64 flex-wrap gap-3 p-5">
                {(["guard", "priest", "baron", "handmaid", "prince", "king", "countess", "princess"] as CardId[]).map(
                  (c) => (
                    <PlayingCard key={c} id={c} width="110px" />
                  ),
                )}
                <PlayingCard faceDown width="110px" />
              </Felt>
            </div>
          </Section>
        </div>
      </div>
    </Page>
  );
}
