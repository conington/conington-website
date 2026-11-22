import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Winter Games",
  description: "Unlisted winter games for a work team.",
  robots: { index: false, follow: false },
};

// Players see this page, so it has no host links. Host links live only on /winter-games/host.

export default function WinterGamesPage() {
  return (
    <main className="wg-shell wg-landing">
      <h1 className="wg-titlecard">Winter Games</h1>
      <section className="wg-card wg-playcard">
        <h2>Race to the North Pole, Holiday Trivia and Holiday Doodles</h2>
        <p>One link for every game. Open it in your browser, type your name once, and the game changes by itself.</p>
        <Link className="wg-btn wg-btn-big" href="/winter-games/play">
          Play
        </Link>
      </section>
      <section className="wg-card wg-game">
        <h2>Winter Bingo</h2>
        <p>Your own picture card in your browser. Click a picture when the caller calls it.</p>
        <div className="wg-row">
          <Link className="wg-btn" href="/winter-games/bingo">
            Play Bingo
          </Link>
        </div>
      </section>
    </main>
  );
}
