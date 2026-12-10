import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { call } from "@/sims/api";
import { count, duration } from "@/sims/format";
import type { RunRecord } from "@/sims/types";

type ActiveRun = { id: string; status: string; name: string; done: number; total: number };

const POLL_MS = 2000; // while a run is going
const RETRY_MS = 5000; // while the server can't be reached

// Toasts about things that happen away from the page you're on: a simulation
// finished (or failed), or the game server stopped answering. Renders nothing
// itself; mounted once in App.tsx. It asks the server's cheap
// /api/simulations/active, again on every page change and while a run is going;
// a run that drops off that list has finished.
export function RunToasts() {
  const navigate = useNavigate();
  const location = useLocation();
  const here = useRef(location.pathname); // read inside the timers
  const known = useRef(new Map<string, string>()); // running run id -> name
  const reached = useRef(false); // the server answered at least once
  const down = useRef(false);
  const [focus, setFocus] = useState(0); // bumped when the window gets focus back

  useEffect(() => {
    here.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    const onFocus = () => setFocus((n) => n + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const finished = (id: string, name: string) => {
      call<RunRecord>(`/api/simulations/${id}`)
        .then((run) => {
          if (here.current === `/stats/${id}`) return; // you're looking at it
          const open = { label: "Open stats", onClick: () => navigate(`/stats/${id}`) };
          if (run.status === "done")
            toast.success(`Run finished: ${name}`, {
              description: `${count(run.progress.done)} games in ${duration(run.durationSec)}`,
              action: open,
            });
          else if (run.status === "failed")
            toast.error(`Run failed: ${name}`, { description: run.error ?? undefined, action: open });
        })
        .catch(() => {}); // deleted meanwhile: nothing to say
    };

    const poll = () =>
      call<ActiveRun[]>("/api/simulations/active")
        .then((active) => {
          if (cancelled) return;
          reached.current = true;
          if (down.current) {
            down.current = false;
            toast.dismiss("server-down");
          }
          const now = new Map(active.map((r) => [r.id, r.name]));
          for (const [id, name] of known.current) if (!now.has(id)) finished(id, name);
          known.current = now;
          if (now.size) timer = window.setTimeout(poll, POLL_MS);
        })
        .catch(() => {
          if (cancelled) return;
          // only news if it was there before: pages show their own notice when it never was
          if (reached.current && !down.current) {
            down.current = true;
            toast.error("Can't reach the game server", {
              id: "server-down",
              description: "Start it again from the project root with python dev.py.",
              duration: Infinity,
            });
          }
          timer = window.setTimeout(poll, RETRY_MS);
        });

    poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [location.key, focus, navigate]);

  return null;
}
