/**
 * Returned only after the host code checks out. Keep these paths out of
 * client components so the locked page cannot leak them.
 */
export type HostHubGame = {
  href: string;
  title: string;
  note: string;
  action: string;
  tone: "bingo" | "trivia" | "doodles" | "escape";
};

export type HostHubPayload = {
  playerHub: {
    path: string;
    label: string;
    note: string;
  };
  sameCodeNote: string;
  games: HostHubGame[];
};

export function hostHubPayload(): HostHubPayload {
  return {
    playerHub: {
      path: "/fall-fest",
      label: "Player hub",
      note: "Share this in Webex so the team can open the games.",
    },
    sameCodeNote:
      "Trivia and Monster Doodles ask for their own host code on those screens. It's the same code.",
    games: [
      {
        href: "/bingo/host",
        title: "Spooky Bingo",
        note: "Drop clues through the day",
        action: "Open booth",
        tone: "bingo",
      },
      {
        href: "/fall-trivia/host",
        title: "Fall Trivia",
        note: "Run live on the call",
        action: "Open booth",
        tone: "trivia",
      },
      {
        href: "/monster-doodles/host",
        title: "Monster Doodles",
        note: "One round, 2 minutes to draw",
        action: "Open booth",
        tone: "doodles",
      },
      {
        href: "/haunted-server-room",
        title: "Haunted Server Room",
        note: "Self-paced. No host controls.",
        action: "Open the room",
        tone: "escape",
      },
    ],
  };
}
