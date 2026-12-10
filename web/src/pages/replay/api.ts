import { call } from "@/sims/api";

// The replay page's calls to server.py (lln/tools.py does the work).

// One round of a checked game: who dealt, the burned card and everyone's first
// card (LLN letters, by seat), for writing a deck by hand.
export type CheckedRound = {
  number: number;
  line: number; // the [Round] tag's line in the text
  dealer: number;
  burn: string | null;
  hands: (string | null)[];
  turns: number; // turns the text plays in this round
  winners: number[] | null; // null: the text stops in the middle of this round
};

export type CheckedGame = {
  number: number;
  players: { name: string; strategy: string }[];
  target: number | null;
  rounds: CheckedRound[] | null; // null: not checked (a long file: only the first 200 games are)
  checked: boolean;
  finished?: boolean; // someone won the game (a draft may stop before that)
  winner?: number | null;
};

export type LlnCheck = {
  error: { line: number | null; message: string } | null; // the first problem; drafts are fine
  complete: boolean; // also a complete LLN file, as a simulation saves them
  incomplete: string | null; // why it isn't (e.g. "game 1 has no [Score] tag")
  games: CheckedGame[];
};

export const checkLln = (text: string, signal?: AbortSignal) =>
  call<LlnCheck>("/api/lln/check", { method: "POST", body: JSON.stringify({ text }), signal });

// A turn in a run's saved games whose LLN move matched the search.
export type Moment = {
  game: number;
  round: number;
  cycle: number;
  seat: number; // 0-based
  player: string;
  strategy: string; // bot id
  move: string; // as written, e.g. "Q#"
};

export const findInRun = (runId: string, move: string) =>
  call<{ total: number; moments: Moment[] }>(
    `/api/simulations/${runId}/find?move=${encodeURIComponent(move)}&limit=200`,
  );

// One game of a run, as an LLN file of its own.
export async function runGame(runId: string, game: number): Promise<string> {
  const r = await fetch(`/api/simulations/${runId}/games/${game}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
