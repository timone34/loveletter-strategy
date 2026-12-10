// Starting points for the replay page: a draft to type a scene into, and
// moments to search a run for (a regular expression on one turn's LLN move).

// A draft: no [Score] or [Result] needed, and it may stop after any move (the
// table then says "The recording ends here"). This one is a single turn: Bob
// holds the Princess and plays her.
export const TEMPLATE = `[Version: 1.5]
[Seat 1: Alice, CardCounter]
[Seat 2: Bob, RandomChoice]
[Seat 3: Charlie, NoPrincess]
[Seat 4: Diane, RandomChoice]
[Target: 3]

[Game: 1]
[Round: 1]
// the deck from the top: the burned card, one card each from the dealer's
// left (seat 1 deals the first round), then the draws in order
[Deck: gQgpBHgggpBHPPKC]
// one line per cycle, in turn order: card, target seat, :guess; # = rejected
1. Q#
`;

export type Preset = { label: string; move: string };

export const PRESETS: Preset[] = [
  { label: "Plays the Princess", move: "Q#" },
  { label: "Guard hits", move: "g\\d:[pBHPKCQ]#" },
  { label: "Guard hits the Princess", move: "g\\d:Q#" },
  { label: "Baron backfires", move: "B\\d<#" },
  { label: "Prince knocks out", move: "P\\d#" },
  { label: "King swap", move: "K\\d" },
  { label: "Countess", move: "C" },
];
