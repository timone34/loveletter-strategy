import type { ReactNode } from "react";
import { CircleAlert, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

// A short message in place of content: "No runs yet", "Can't reach the server"
// (tone "error"), with an optional button on the right. Built on shadcn's Alert.
export function Notice({
  children,
  action,
  tone = "info",
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  tone?: "info" | "error";
  className?: string;
}) {
  const Icon = tone === "error" ? CircleAlert : Info;
  return (
    <Alert
      variant={tone === "error" ? "destructive" : "default"}
      className={`flex items-center gap-3 border-dashed bg-transparent px-4 py-3 ${className ?? ""}`}
    >
      <Icon className="size-4 flex-none" />
      <AlertDescription className="flex-1 text-label text-pretty text-muted-foreground [&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:whitespace-nowrap [&_code]:text-foreground">
        {children}
      </AlertDescription>
      {action && <div className="flex-none">{action}</div>}
    </Alert>
  );
}

// Grey placeholder blocks while something loads: `rows` bars of the given height.
export function Loading({ rows = 3, height = "h-10", label }: { rows?: number; height?: string; label: string }) {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`${height} w-full rounded-lg`} />
      ))}
    </div>
  );
}
