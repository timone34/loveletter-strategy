import type { ReactNode } from "react";
import { Card } from "../../../components/Card";
import { CARD_BY_ID } from "../../../components/cardData";
import type { FeedEntry, GameStatus } from "../useGame";
import type { Prompt, TableView } from "../types";
import { CardRow } from "./CardRow";

type Props = {
  table: TableView | null;
  caption: string; // what just happened, when nothing else needs saying
  prompt: Prompt | null;
  status: GameStatus;
  winner: number | null;
  ended: boolean; // a replayed draft ran out of moves
  replay: boolean; // a game from LLN: "Replay again" and "Edit LLN" instead of "New game" and "Table settings"
  error: string | null;
  onChoose: (index: number) => void;
  onCancel: () => void; // "Back" on a target or guess prompt
  onNewGame: () => void;
  onSettings: () => void;
  opponents: string[]; // names of the bots at the table, for the "ready" text before a game
  watching: boolean; // four bots, no seat of yours
  onResume: () => void;
  onReconnect: () => void;
  feed: FeedEntry[]; // for the round summary
};

// What the table tells you, without a box: two cells of the felt's middle row,
// either side of the deck (Play.tsx). Left, in words: what just happened, or
// what's asked of you (a prompt, a round's result, the game's end). Right: only
// what you can click or should look at (the guess cards, the showdown, buttons).
// Choosing a card happens in your hand and a target on the glowing seats.
export function TableTalk(props: Props) {
  const say = message(props);
  return (
    <>
      <div
        className="flex max-w-[340px] flex-col items-end gap-1.5 justify-self-end text-right [grid-area:1/1]"
        aria-live="polite"
      >
        {say.title ? (
          <>
            {/* rises in whenever it changes */}
            <h2
              key={say.title}
              className="animate-rise text-title leading-tight font-semibold tracking-[-0.02em] text-pretty text-(--on-primary) motion-reduce:animate-none"
            >
              {say.title}
            </h2>
            {say.text && <p className={TEXT}>{say.text}</p>}
            {say.back && (
              <button type="button" className={BACK} onClick={props.onCancel}>
                ← Pick another card (Esc)
              </button>
            )}
          </>
        ) : (
          <p className="text-small leading-normal text-pretty text-[rgb(250_250_246/85%)]">{say.text}</p>
        )}
      </div>
      <div className="justify-self-start [grid-area:1/3]">{say.stage}</div>
    </>
  );
}

type Message = { title?: string; text?: ReactNode; back?: boolean; stage?: ReactNode };

function message(props: Props): Message {
  const { table, prompt, status, winner, error } = props;
  const button = (label: string, onClick: () => void, main = false) => (
    <button key={label} type="button" className={main ? MAIN : OPTION} onClick={onClick}>
      {label}
    </button>
  );
  const buttons = (...list: ReactNode[]) => <div className="flex flex-wrap gap-2">{list}</div>;
  const again = (main = true) => button(props.replay ? "Replay again" : "New game", props.onNewGame, main);
  const settings = button(props.replay ? "Edit LLN" : "Table settings", props.onSettings);

  if (!status.connected)
    return {
      title: "Can't reach the game server",
      text: (
        <>
          Start it from the project root with{" "}
          <code className="rounded-sm bg-black/25 px-1.5 py-0.5 font-mono whitespace-nowrap">python dev.py</code>, then
          try again.
        </>
      ),
      stage: buttons(button("Try again", props.onReconnect, true)),
    };

  if (error) return { title: "Something went wrong", text: error, stage: buttons(again(), settings) };

  if (prompt && table) return promptMessage(prompt, table, props.onChoose);

  if (winner !== null && table) {
    const name = winner === table.youSeat ? "You win" : `${table.players[winner].name} wins`;
    return {
      title: `${name} the game!`,
      stage: props.replay
        ? buttons(again(), settings)
        : buttons(button(props.watching ? "Watch another" : "Play again", props.onNewGame, true)),
    };
  }

  if (props.ended) return { title: "The recording ends here", stage: buttons(again(), settings) };

  if (!status.running)
    return {
      title: "Ready when you are",
      text: props.replay
        ? "The game from your LLN, move for move."
        : props.watching
          ? `${listNames(props.opponents)} are ready to play.`
          : `${listNames(props.opponents)} are waiting for a fourth.`,
      stage: buttons(button(props.replay ? "Start the replay" : "New game", props.onNewGame, true), settings),
    };

  const summary = roundSummary(props.feed);
  if (summary) return summaryMessage(summary, table ?? summary.table);

  if (status.paused)
    return { title: "Paused", text: "Space to carry on.", stage: buttons(button("Resume", props.onResume, true)) };

  return { text: props.caption };
}

function promptMessage(prompt: Prompt, table: TableView, onChoose: (i: number) => void): Message {
  const back = prompt.kind !== "card" && !!prompt.cancellable;
  switch (prompt.kind) {
    case "card":
      return {
        title: "Your move",
        text: prompt.forced
          ? "You hold the Countess with a King or Prince, so the Countess must be played."
          : "Click a card in your hand, or press 1 or 2.",
      };

    case "target":
      return {
        title: `Who gets your ${CARD_BY_ID[prompt.card].name}?`,
        text: "Click a glowing seat, or press its number.",
        back,
      };

    case "guess":
      return {
        title: `What is ${table.players[prompt.target].name} holding?`,
        text: "Click a card, or press its number.",
        back,
        // the guessable cards, picked like a card from your hand; the key is the
        // number on the card (2 = Priest ... 8 = Princess)
        stage: (
          <CardRow
            cards={prompt.options}
            width="var(--opp-hand-w)"
            overlap={0.3}
            onPick={onChoose}
            label={(id) => `Guess ${CARD_BY_ID[id].name}`}
          />
        ),
      };
  }
}

// ----- Between rounds ----- //

type Summary = { round: number; winners: number[]; showdown: FeedEntry["event"] | null; table: TableView };

// While the last event is a round's end (or its showdown), what happened in it.
function roundSummary(feed: FeedEntry[]): Summary | null {
  const last = feed[feed.length - 1];
  if (!last || last.event.type !== "round_end") return null;
  const prev = feed[feed.length - 2];
  return {
    round: last.event.number,
    winners: last.event.winners,
    showdown: prev?.event.type === "showdown" ? prev.event : null,
    table: last.table,
  };
}

function summaryMessage({ round, winners, showdown }: Summary, table: TableView): Message {
  const name = (seat: number) => (seat === table.youSeat ? "You" : table.players[seat].name);
  const title = `${winners.map(name).join(" and ")} ${winners.length === 1 && winners[0] !== table.youSeat ? "wins" : "win"} round ${round}`;
  if (!showdown || showdown.type !== "showdown") return { title, text: "Last one standing." };

  const tied = Object.keys(showdown.discard_totals).length > 0;
  return {
    title,
    text: tied ? "A tie at the showdown, so the discards decided." : "The highest card at the showdown.",
    stage: (
      <div className="flex flex-wrap gap-3.5">
        {Object.entries(showdown.contender_hands).map(([seat, card]) => {
          const s = Number(seat);
          const won = winners.includes(s);
          return (
            <figure
              key={seat}
              className={`m-0 flex flex-col items-center gap-1.5 text-tiny ${won ? "font-bold text-(--on-primary)" : "text-[rgb(250_250_246/70%)]"}`}
            >
              <Card
                id={card}
                width="var(--opp-hand-w)"
                className={won ? "shadow-[0_0_0_2px_var(--on-primary),0_12px_24px_-12px_rgb(0_0_0/55%)]" : undefined}
              />
              <figcaption>
                {name(s)}
                {tied && showdown.discard_totals[seat] !== undefined && (
                  <small> · {showdown.discard_totals[seat]} in discards</small>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
    ),
  };
}

// ["Alice", "Bob", "Charlie"] -> "Alice, Bob and Charlie"
function listNames(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// light text and controls on the felt (the same in both themes)
const TEXT = "text-small leading-normal text-pretty text-[rgb(250_250_246/78%)]";
const OPTION =
  "inline-flex items-center rounded-full border border-[rgb(250_250_246/35%)] bg-[rgb(250_250_246/10%)] px-3.5 py-1.5 text-label font-semibold text-(--on-primary) outline-none transition-colors duration-(--motion-fast) hover:bg-[rgb(250_250_246/20%)] focus-visible:ring-3 focus-visible:ring-[rgb(250_250_246/45%)]";
const MAIN =
  "inline-flex items-center rounded-full bg-(--on-primary) px-4 py-1.5 text-label font-semibold text-[#2f3a24] shadow-[0_8px_18px_-10px_rgb(0_0_0/60%)] outline-none transition-[background-color,translate] duration-(--motion-fast) hover:-translate-y-px hover:bg-white focus-visible:ring-3 focus-visible:ring-[rgb(250_250_246/45%)]";
const BACK =
  "py-0.5 text-label text-[rgb(250_250_246/70%)] outline-none hover:text-(--on-primary) hover:underline focus-visible:text-(--on-primary) focus-visible:underline";
