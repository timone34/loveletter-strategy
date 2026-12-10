import { BrowserRouter, Navigate, Routes, Route, useLocation, useParams } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HINT_TIMING } from "@/components/hintTiming";
import { RunToasts } from "@/components/RunToasts";
import ComingSoon from "./pages/ComingSoon";
import Home from "./pages/home/Home";
import Play from "./pages/play/Play";
import Replay from "./pages/replay/Replay";
import Setup from "./pages/setup/Setup";
import History from "./pages/stats/History";
import Dashboard from "./pages/stats/dashboard/Dashboard";
import Styleguide from "./pages/styleguide/Styleguide";

function App() {
  // TooltipProvider: the timing of every hint (see components/Hint.tsx). Toaster:
  // where toast() messages appear (bottom right). RunToasts: "run finished" and
  // "can't reach the server" toasts, on every page.
  return (
    <TooltipProvider {...HINT_TIMING}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          {/* one setup page for every mode; the old addresses lead there */}
          <Route path="/new" element={<FreshSetup />} />
          <Route path="/play" element={<Navigate to="/new?mode=play" replace />} />
          <Route path="/simulate" element={<Navigate to="/new?mode=simulate" replace />} />
          <Route path="/play/table" element={<Play />} />
          <Route path="/replay" element={<Replay />} />
          <Route path="/stats" element={<History />} />
          {/* one run's stats; /dashboard was its address while it was a preview */}
          <Route path="/stats/:id" element={<Dashboard />} />
          <Route path="/stats/:id/dashboard" element={<ToStats />} />
          <Route
            path="/bots"
            element={
              <ComingSoon title="Bots">
                The ladder: every bot version with its results across runs, and two runs side by side.
              </ComingSoon>
            }
          />
          {/* the UI overhaul's workbench: every token and component (not in the menu) */}
          <Route path="/styleguide" element={<Styleguide />} />
          {/* any other address */}
          <Route
            path="*"
            element={
              <ComingSoon eyebrow="404" title="Nothing here">
                This address doesn't lead to a page. Maybe a run was deleted, or a link was cut short.
              </ComingSoon>
            }
          />
        </Routes>
        <RunToasts />
      </BrowserRouter>
      <Toaster position="bottom-right" />
    </TooltipProvider>
  );
}

// A new Setup for every visit, even from /new to /new (the "New" link while
// already there), so it starts again from the defaults.
function FreshSetup() {
  return <Setup key={useLocation().key} />;
}

// old links to the dashboard preview land on the run's Stats page
function ToStats() {
  return <Navigate to={`/stats/${useParams().id}`} replace />;
}

export default App;
