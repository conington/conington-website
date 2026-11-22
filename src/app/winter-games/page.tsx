import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Winter Games",
  description: "Unlisted winter games for a work team.",
  robots: { index: false, follow: false },
};

const GAMES = [
  {
    name: "Holiday Trivia",
    blurb: "A question on the shared screen. Click your answer in your browser. Fast and right scores more.",
    play: "/winter-games/trivia",
    host: "/winter-games/trivia/host",
    hostLabel: "Host desk (needs the host code)",
  },
  {
    name: "Holiday Doodles",
    blurb: "Everyone draws the same Christmas prompt with the mouse, then votes for a favorite.",
    play: "/winter-games/doodles",
    host: "/winter-games/doodles/host",
    hostLabel: "Host desk (needs the host code)",
  },
  {
    name: "Race to the North Pole",
    blurb: "Pick a tree, roll on your turn, dodge icy slides, and collect 3 gifts to win.",
    play: "/winter-games/board",
    host: "/winter-games/board/host",
    hostLabel: "Shared board for the host",
  },
  {
    name: "Winter Bingo",
    blurb: "Each player gets their own picture card. The caller calls pictures one at a time.",
    play: "/winter-games/bingo",
    host: "/winter-games/bingo/caller",
    hostLabel: "Caller page",
  },
] as const;

export default function WinterGamesPage() {
  return (
    <main className="wg-shell wg-landing">
      <h1 className="wg-titlecard">Winter Games</h1>
      <p className="wg-landing-lede">Pick a game. Players open the game link in their browser and type their name.</p>
      <ul className="wg-games">
        {GAMES.map((game) => (
          <li key={game.name} className="wg-card wg-game">
            <h2>{game.name}</h2>
            <p>{game.blurb}</p>
            <div className="wg-row">
              <Link className="wg-btn" href={game.play}>
                Play
              </Link>
              <Link className="wg-btn ice" href={game.host}>
                {game.hostLabel}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
