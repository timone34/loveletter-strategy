// /styleguide: every colour token and the building blocks of the new look, in
// one place, with a switcher between candidate palettes (src/palette.ts) and
// light/dark. Not linked from the menu; it's a workbench for the UI overhaul
// (docs/ui-overhaul.md, phase 2). The palette picked here applies to the whole
// site until it's changed back to "Current".

import { useState } from "react";
import { Card as PlayingCard } from "@/components/Card";
import type { CardId } from "@/components/cardData";
import { Footer, Header } from "@/components/Header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PALETTES, usePalette, type PaletteId } from "@/palette";
import { useTheme, type Theme } from "@/theme";
import { Felt, MiniChart, Preview, Section, Swatches, WinBars, type Token } from "./parts";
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
  { name: "--warn-bg", use: "Warning" },
  { name: "--error-text", use: "Error" },
];

const TYPE = [
  { size: 64, weight: 700, label: "Display", text: "Find the perfect game." },
  { size: 40, weight: 650, label: "Page title", text: "2× PriestKnowledge vs 2× NoPrincess" },
  { size: 28, weight: 600, label: "Section", text: "Win rate over the run" },
  { size: 20, weight: 600, label: "Card title", text: "Simulate" },
  {
    size: 16,
    weight: 400,
    label: "Body",
    text: "Love Letter is a four-player game of hidden hands and educated guesses.",
  },
  { size: 14, weight: 400, label: "Small", text: "Lines show the 95% interval; the vertical line is a fair 1 in 4." },
  { size: 12, weight: 500, label: "Label", text: "ROUNDS PER GAME · 5.82" },
];

const LLN = [
  "[Round: 1]  [Deck: CBpBQgpgggHPgPKH]",
  "1. g1:H p2 g1:Q# -",
  "2. g3:H g2:B# H -",
  "3. - p4* g3:K -",
  "4. - P3 B3<# -",
];

export default function Styleguide() {
  const { palette, setPalette } = usePalette();
  const { theme, setChoice } = useTheme();
  const [view, setView] = useState("details");
  const current = PALETTES.find((p) => p.id === palette)!;
  const deps = [palette, theme];

  return (
    <div className="page">
      <Header />
      <Tabs value={view} onValueChange={setView} className="mx-auto w-full max-w-[1240px] gap-8 px-8 pb-16">
        {/* the controls stay on screen while scrolling */}
        <div className="sticky top-0 z-10 -mx-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-b bg-background/90 px-8 py-4 backdrop-blur">
          <div className="mr-auto">
            <h1 className="text-2xl font-semibold tracking-tight">Styleguide</h1>
            <p className="text-sm text-muted-foreground">
              Pick a palette here; the whole site follows until you switch back to Current.
            </p>
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            value={palette}
            onValueChange={(v) => v && setPalette(v as PaletteId)}
            aria-label="Palette"
          >
            {PALETTES.map((p) => (
              <ToggleGroupItem key={p.id} value={p.id}>
                {p.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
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
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="compare">Compare all</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="details" className="flex flex-col gap-12">
          <p className="max-w-2xl text-muted-foreground">
            <span className="font-semibold text-foreground">{current.name}.</span> {current.note}
          </p>

          <Section title="Colours" note="The tokens a palette sets. Values update as you switch.">
            <Swatches tokens={CORE} deps={deps} />
          </Section>

          <Section title="Fixed colours" note="Not part of a palette: players keep their colours everywhere.">
            <Swatches tokens={FIXED} deps={deps} />
          </Section>

          <Section title="Type" note="Geist; Geist Mono only for LLN.">
            <div className="flex flex-col divide-y rounded-2xl border bg-card">
              {TYPE.map((t) => (
                <div key={t.size} className="grid grid-cols-[9rem_1fr] items-baseline gap-6 px-6 py-4">
                  <span className="text-xs text-muted-foreground">
                    {t.label} · {t.size}px
                  </span>
                  <span
                    className="truncate tracking-tight"
                    style={{ fontSize: t.size, fontWeight: t.weight, lineHeight: 1.15 }}
                  >
                    {t.text}
                  </span>
                </div>
              ))}
              <div className="grid grid-cols-[9rem_1fr] items-baseline gap-6 px-6 py-4">
                <span className="text-xs text-muted-foreground">LLN · 13px mono</span>
                <span className="font-mono text-[13px]">1. g1:H p2 g1:Q# -</span>
              </div>
            </div>
          </Section>

          <Section title="Controls" note="shadcn components on our tokens (phase 3 restyles them).">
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
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Today's styles:</span>
                  <button className="btn">Change</button>
                  <button className="btn btn--primary">Run again</button>
                  <span className="chip">First to 3</span>
                  <span className="status status--running">Running</span>
                </div>
              </div>
            </div>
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
              <div className="flex gap-4">
                {(["play", "simulate", "stats"] as CardId[]).map((c) => (
                  <PlayingCard key={c} id={c} width="150px" />
                ))}
              </div>
              <Felt className="min-h-64 gap-3 p-5">
                {(["guard", "priest", "baron", "princess"] as CardId[]).map((c) => (
                  <PlayingCard key={c} id={c} width="110px" />
                ))}
                <PlayingCard faceDown width="110px" />
              </Felt>
            </div>
          </Section>
        </TabsContent>

        <TabsContent value="compare">
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {PALETTES.map((p) => (
              <Preview key={p.id} id={p.id} active={palette === p.id} onUse={() => setPalette(p.id)} />
            ))}
          </div>
        </TabsContent>
      </Tabs>
      <Footer />
    </div>
  );
}
