import { useState } from "react";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, Segmented, Stepper, Toggle } from "@/components/Field";
import { Heart } from "@/components/Heart";
import { Hint } from "@/components/Hint";
import { Loading, Notice } from "@/components/Notice";
import { SectionTitle } from "@/components/SectionTitle";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// The styleguide's "Shared components" section (phase 3): every shadcn part
// the site uses and our own wrappers on top of them, live, so a restyle can be
// checked here in both themes before it reaches the pages.

const RUNS = [
  { name: "PriestKnowledge vs 3× Random", games: "10,000", status: "done" },
  { name: "Mirror: Card Counter v2", games: "4,120 / 10,000", status: "running" },
  { name: "Old format run", games: "5,000", status: "outdated" },
  { name: "Broken bot", games: "12", status: "failed" },
];

export function ComponentsDemo() {
  const [games, setGames] = useState(1000);
  const [wins, setWins] = useState(3);
  const [rotate, setRotate] = useState(true);
  const [speed, setSpeed] = useState("normal");
  const [picked, setPicked] = useState<Set<number>>(new Set([1]));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* settings: our Field wrappers on shadcn parts */}
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-6">
        <SectionTitle n={4} title="Run" note="SectionTitle + Field rows" className="mb-0" />
        <Field
          label="Run name"
          htmlFor="sg-run"
          aside={
            <Button variant="link" size="xs" className="h-auto p-0">
              Use lineup
            </Button>
          }
        >
          <Input id="sg-run" className="h-10 text-small" placeholder="PriestKnowledge vs 3× Random" />
        </Field>
        <Field label="Games" hint="A win rate from this many games is accurate to roughly ±3 points.">
          <Segmented<number>
            label="Games"
            value={games}
            onChange={setGames}
            options={[100, 1000, 10_000, 100_000].map((n) => ({
              value: n,
              label: n >= 1000 ? `${n / 1000}k` : `${n}`,
            }))}
          />
        </Field>
        <Field label="Round wins to win">
          <Stepper label="Round wins to win" value={wins} min={1} max={9} onChange={setWins}>
            <span className="flex gap-0.5 text-body text-accent-foreground">
              {Array.from({ length: wins }, (_, i) => (
                <Heart key={i} />
              ))}
            </span>
          </Stepper>
        </Field>
        <Field label="Seats">
          <Toggle checked={rotate} onChange={setRotate}>
            Rotate seats every game
          </Toggle>
        </Field>
        <Field label="Bot version">
          <Select defaultValue="v2">
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="v1">v1</SelectItem>
              <SelectItem value="v2">v2 (fast)</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      {/* states and feedback */}
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-6">
        <SectionTitle
          n={5}
          title="Feedback"
          note="Notice, Loading, StatusBadge, Tooltip, Hint, toast"
          className="mb-0"
        />
        <div className="flex flex-wrap gap-2">
          {["queued", "running", "done", "outdated", "failed"].map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
        <Notice>No simulations yet. Your runs will be listed here and under History.</Notice>
        <Notice
          tone="error"
          action={
            <Button variant="outline" size="sm">
              Try again
            </Button>
          }
        >
          Can't reach the server. Start it with <code>uvicorn server:app --port 8000</code>.
        </Notice>
        <Loading label="Loading" rows={2} height="h-8" />
        <div className="flex flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Hover me</Button>
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              Pause <Kbd>Space</Kbd>
            </TooltipContent>
          </Tooltip>
          <Button variant="outline" onClick={() => toast.success("Run finished: 10,000 games in 33 s")}>
            Show a toast
          </Button>
          <ToggleSpeed value={speed} onChange={setSpeed} />
        </div>
        {/* Hint: our replacement for the browser's title="" tooltip */}
        <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small">
            <span className="font-semibold">Hint</span>
            {["Guard", "Priest", "Baron", "Handmaid"].map((c, i) => (
              <Hint key={c} text={`Won 2${i}.4% after playing the ${c} (95% interval 2${i}.1% – 2${i}.8%)`}>
                <span tabIndex={0} className="cursor-default rounded-sm underline decoration-dotted underline-offset-4">
                  {c}
                </span>
              </Hint>
            ))}
          </div>
          <p className="text-label text-muted-foreground">
            Slide along the row: the first hint waits 400 ms, the next ones open at once, and each closes as soon as you
            leave it. Tab works too, Escape closes. Timing in components/hintTiming.ts.
          </p>
        </div>
      </div>

      {/* overlays */}
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-6 lg:col-span-2">
        <SectionTitle n={6} title="Overlays" note="Dialog, AlertDialog, Sheet, DropdownMenu" className="mb-0" />
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Round summary</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Round 3 to Charlie</DialogTitle>
                <DialogDescription>Charlie wins the showdown with a King against Diane's Priest.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button>Next round</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 /> Delete 2 runs
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete 2 simulations?</AlertDialogTitle>
                <AlertDialogDescription>
                  Their stats and game records are removed from the history. This can't be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Cheat sheet</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Cheat sheet</SheetTitle>
                <SheetDescription>The eight cards, their counts and what they do.</SheetDescription>
              </SheetHeader>
              <ScrollArea className="h-80 px-4">
                <ol className="flex flex-col gap-3 pb-4 text-small">
                  {["Guard", "Priest", "Baron", "Handmaid", "Prince", "King", "Countess", "Princess"].map((c, i) => (
                    <li key={c} className="flex gap-3">
                      <Kbd>{i + 1}</Kbd> {c}
                    </li>
                  ))}
                </ol>
              </ScrollArea>
            </SheetContent>
          </Sheet>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Run again</DropdownMenuItem>
              <DropdownMenuItem>Download LLN</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  aria-label="Select all"
                  checked={picked.size === RUNS.length ? true : picked.size ? "indeterminate" : false}
                  onCheckedChange={() => setPicked(picked.size === RUNS.length ? new Set() : new Set(RUNS.keys()))}
                />
              </TableHead>
              <TableHead>Run</TableHead>
              <TableHead className="text-right">Games</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {RUNS.map((r, i) => (
              <TableRow key={r.name} data-state={picked.has(i) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox
                    aria-label={`Select ${r.name}`}
                    checked={picked.has(i)}
                    onCheckedChange={() => {
                      const next = new Set(picked);
                      if (!next.delete(i)) next.add(i);
                      setPicked(next);
                    }}
                  />
                </TableCell>
                <TableCell className="max-w-40 truncate font-medium">{r.name}</TableCell>
                <TableCell className="text-right tabular-nums">{r.games}</TableCell>
                <TableCell className="text-right">
                  <StatusBadge status={r.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Label className="text-label text-muted-foreground">Rows: shadcn Table, Checkbox, StatusBadge.</Label>
      </div>
    </div>
  );
}

// the speed pill from the table toolbar, as text
function ToggleSpeed({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Segmented<string>
      label="Speed"
      value={value}
      onChange={onChange}
      options={[
        { value: "slow", label: "Slow" },
        { value: "normal", label: "Normal" },
        { value: "fast", label: "Fast" },
      ]}
    />
  );
}
