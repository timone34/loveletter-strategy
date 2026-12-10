import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// Small form controls shared by pages with settings (the Setup page). Each is a
// plain controlled component: pass the value, get the new one in onChange.
// They're thin wrappers around shadcn parts (components/ui/), so every settings
// row looks the same and a page only says what it wants, not how it's styled.

type FieldProps = {
  label: string;
  hint?: ReactNode;
  htmlFor?: string; // the id of the input inside, so clicking the label focuses it
  aside?: ReactNode; // shown at the right of the label, e.g. a small button
  children: ReactNode;
};

// The uppercase label above a control (SEED, GAMES): also used on its own.
const LABEL = "text-label font-semibold tracking-[0.06em] text-muted-foreground uppercase";

// A label above a control, with an optional hint below it.
export function Field({ label, hint, htmlFor, aside, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        {htmlFor ? (
          <Label htmlFor={htmlFor} className={LABEL}>
            {label}
          </Label>
        ) : (
          <span className={LABEL}>{label}</span>
        )}
        {aside}
      </div>
      {children}
      {hint && <small className="text-label leading-snug text-muted-foreground">{hint}</small>}
    </div>
  );
}

type Option<T> = { value: T; label: string };

// A row of buttons where exactly one is selected (like radio buttons): a
// shadcn ToggleGroup that can't be emptied (clicking the chosen one keeps it).
// A value that isn't one of the options (e.g. a typed-in game count) selects none.
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label={label}
      className="w-full"
      value={String(value)}
      onValueChange={(v) => {
        const o = options.find((o) => String(o.value) === v);
        if (o) onChange(o.value);
      }}
    >
      {options.map((o) => (
        <ToggleGroupItem key={String(o.value)} value={String(o.value)} className="flex-1">
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

// − value + for small whole numbers, with anything extra (the hearts) after it.
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  children,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="Fewer"
      >
        <Minus />
      </Button>
      <span className="w-8 text-center text-title font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="More"
      >
        <Plus />
      </Button>
      {children && <span className="ml-2 flex min-w-0 items-center">{children}</span>}
    </div>
  );
}

// An on/off switch with a text label beside it (clicking the text flips it too).
export function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Label className="flex w-fit cursor-pointer items-center gap-3 text-small font-medium">
      <Switch checked={checked} onCheckedChange={onChange} />
      {children}
    </Label>
  );
}
