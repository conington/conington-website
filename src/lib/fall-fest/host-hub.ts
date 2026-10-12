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
  codeNote?: string;
};

export type HostHubPayload = {
  playerHub: {
    path: string;
    url: string;
    label: string;
    note: string;
  };
  games: HostHubGame[];
};

const SAME_CODE = "Asks for the host code again. It's the same code.";

export function hostHubPayload(): HostHubPayload {
  return {
    playerHub: {
      path: "/fall-fest",
      url: "https://conington.org/fall-fest",
      label: "Player hub",
      note: "Share this in Webex so the team can open the games.",
    },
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
        codeNote: SAME_CODE,
      },
      {
        href: "/monster-doodles/host",
        title: "Monster Doodles",
        note: "One round, 2 minutes to draw",
        action: "Open booth",
        tone: "doodles",
        codeNote: SAME_CODE,
      },
      {
        href: "/haunted-server-room",
        title: "Haunted Server Room",
        note: "Escape room, live at the party. No host controls.",
        action: "Open the room",
        tone: "escape",
      },
    ],
  };
}
