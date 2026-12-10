import { Hint } from "@/components/Hint";
import type { ReactNode } from "react";
import { Card } from "../../../components/Card";
import { CARD_BY_ID } from "../../../components/cardData";
import type { FeedEntry, GameStatus } from "../useGame";
import type { Prompt, TableView } from "../types";

type Props = {
  table: TableView | null;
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
  opponents: string[]; // names of the bots at the table, for the "waiting" text before a game
  watching: boolean; // four bots, no seat of yours
  onResume: () => void;
  onReconnect: () => void;
  feed: FeedEntry[]; // for the round summary
};

// The box beside the deck: whatever needs your attention right now.
export function TablePanel(props: Props) {
  const { table, prompt, status, winner, error } = props;
  const again = (
    <button type="button" className={OPTION} onClick={props.onNewGame}>
      {props.replay ? "Replay again" : "New game"}
    </button>
  );
  const settings = (
    <button type="button" className={OPTION} onClick={props.onSettings}>
      {props.replay ? "Edit LLN" : "Table settings"}
    </button>
  );

  if (!status.connected) {
    return (
      <Panel title="Can't reach the game server">
        <p className={TEXT}>
          Start it from the project root with{" "}
          <code className="rounded-sm bg-black/25 px-1.5 py-0.5 font-mono text-label whitespace-nowrap">
            python dev.py
          </code>
          , then try again.
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={OPTION} onClick={props.onReconnect}>
            Try again
          </button>
        </div>
      </Panel>
    );
  }

  if (error) {
    return (
      <Panel title="Something went wrong">
        <p className={TEXT}>{error}</p>
        <div className="flex flex-wrap gap-1.5">
          {again}
          {settings}
        </div>
      </Panel>
    );
  }

  if (prompt && table)
    return <PromptPanel prompt={prompt} table={table} onChoose={props.onChoose} onCancel={props.onCancel} />;

  if (winner !== null && table) {
    const name = winner === table.youSeat ? "You win" : `${table.players[winner].name} wins`;
    return (
      <Panel title={`${name} the game!`}>
        <div className="flex flex-wrap gap-1.5">
          {props.replay ? (
            <>
              {again}
              {settings}
            </>
          ) : (
            <button type="button" className={OPTION} onClick={props.onNewGame}>
              {props.watching ? "Watch another" : "Play again"}
            </button>
          )}
        </div>
      </Panel>
    );
  }

  if (props.ended) {
    return (
      <Panel title="The recording ends here">
        <div className="flex flex-wrap gap-1.5">
          {again}
          {settings}
        </div>
      </Panel>
    );
  }

  if (!status.running) {
    return (
      <Panel title="Ready when you are">
        <p className={TEXT}>
          {props.replay
            ? "The game from your LLN, move for move."
            : props.watching
              ? `${listNames(props.opponents)} are ready to play.`
              : `${listNames(props.opponents)} are waiting for a fourth.`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={OPTION} onClick={props.onNewGame}>
            {props.replay ? "Start the replay" : "New game"}
          </button>
          {settings}
        </div>
      </Panel>
    );
  }

  const summary = roundSummary(props.feed);
  if (summary) return <RoundSummary {...summary} table={table ?? summary.table} />;

  if (status.paused) {
    return (
      <Panel title="Paused">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={OPTION} onClick={props.onResume}>
            Resume
          </button>
        </div>
      </Panel>
    );
  }

  return null;
}

type PromptProps = { prompt: Prompt; table: TableView; onChoose: (i: number) => void; onCancel: () => void };

function PromptPanel({ prompt, table, onChoose, onCancel }: PromptProps) {
  // "Back": choose another card instead (Esc or Backspace)
  const back = prompt.kind !== "card" && prompt.cancellable && (
    <Hint text="Pick another card (Esc)">
      <button type="button" className={BACK} onClick={onCancel}>
        ← Back
      </button>
    </Hint>
  );

  switch (prompt.kind) {
    case "card":
      return (
        <Panel title="Your move">
          <p className={TEXT}>
            {prompt.forced
              ? "You hold the Countess with a King or Prince, so the Countess must be played."
              : "Click a card in your hand to play it, or press 1 or 2."}
          </p>
        </Panel>
      );

    case "target":
      return (
        <Panel title={`Who gets your ${CARD_BY_ID[prompt.card].name}?`}>
          <p className={TEXT}>Click a player, or press their number.</p>
          <div className="flex flex-wrap gap-1.5">
            {prompt.options.map((seat, i) => {
              const p = table.players[seat];
              return (
                <button key={seat} type="button" className={OPTION} onClick={() => onChoose(i)}>
                  <kbd className={KEY}>{i + 1}</kbd>
                  {seat === table.youSeat ? "Yourself" : p.name}
                  {p.protected && <small>protected</small>}
                </button>
              );
            })}
          </div>
          {back}
        </Panel>
      );

    case "guess": {
      const target = table.players[prompt.target].name;
      return (
        <Panel title={`What is ${target} holding?`}>
          <div className="flex flex-wrap gap-1.5">
            {prompt.options.map((id, i) => (
              <button key={id} type="button" className={OPTION} onClick={() => onChoose(i)}>
                {/* the key is the card's value: 2 = Priest ... 8 = Princess */}
                <kbd className={KEY}>{CARD_BY_ID[id].value}</kbd>
                {CARD_BY_ID[id].name}
              </button>
            ))}
          </div>
          {back}
        </Panel>
      );
    }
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

function RoundSummary({ round, winners, showdown, table }: Summary) {
  const name = (seat: number) => (seat === table.youSeat ? "You" : table.players[seat].name);
  const title = `${winners.map(name).join(" and ")} ${winners.length === 1 && winners[0] !== table.youSeat ? "wins" : "win"} round ${round}`;

  if (!showdown || showdown.type !== "showdown") {
    return (
      <Panel title={title}>
        <p className={TEXT}>Last one standing.</p>
      </Panel>
    );
  }

  const tied = Object.keys(showdown.discard_totals).length > 0;
  return (
    <Panel title={title}>
      <p className={TEXT}>
        {tied ? "A tie at the showdown, so the discards decided." : "The highest card at the showdown."}
      </p>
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
                width="56px"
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
    </Panel>
  );
}

// ["Alice", "Bob", "Charlie"] -> "Alice, Bob and Charlie"
function listNames(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// A dark glass box on the felt; it rises in whenever its title changes.
function Panel({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div
      key={title}
      className="flex max-w-[340px] animate-rise flex-col gap-3 justify-self-start rounded-xl border border-[rgb(250_250_246/22%)] bg-[rgb(var(--shadow)/26%)] px-4.5 pt-4 pb-4.5 text-(--on-primary) shadow-[0_14px_30px_-20px_rgb(0_0_0/55%)] backdrop-blur-md motion-reduce:animate-none"
      role="region"
      aria-label={title}
    >
      <h2 className="text-body leading-tight font-semibold tracking-[-0.02em]">{title}</h2>
      {children}
    </div>
  );
}

// light text and controls on the felt (the same in both themes)
const TEXT = "text-label leading-normal text-[rgb(250_250_246/78%)]";
const OPTION =
  "inline-flex items-baseline gap-1.5 rounded-full border border-[rgb(250_250_246/35%)] bg-[rgb(250_250_246/10%)] px-3.5 py-1.5 text-label font-semibold text-(--on-primary) outline-none transition-colors duration-(--motion-fast) hover:bg-(--surface) hover:text-(--primary) focus-visible:bg-(--surface) focus-visible:text-(--primary) [&_small]:text-tiny [&_small]:font-medium [&_small]:opacity-70";
const BACK =
  "self-start py-0.5 text-label text-[rgb(250_250_246/70%)] outline-none hover:text-(--on-primary) hover:underline focus-visible:text-(--on-primary) focus-visible:underline";
// the number key that picks this option (handled in Play.tsx)
const KEY =
  "inline-grid min-w-[1.1rem] place-items-center rounded-[4px] border border-current px-0.5 text-tiny leading-[1.1rem] opacity-60";
