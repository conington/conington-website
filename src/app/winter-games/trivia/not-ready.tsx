import Link from "next/link";

import { ShowMast } from "./decorations";

export function NotReady() {
  return (
    <main className="wt-shell">
      <div className="wt-frame">
        <article className="wt-desk">
          <p className="wt-back">
            <Link href="/winter-games">← All Winter Games</Link>
          </p>
          <ShowMast eyebrow="Please stand by" plate={<LivePlate />} />
          <h1 className="wt-title">The game is not set up yet</h1>
          <p className="wt-lede">
            The scoreboard isn&apos;t connected. Check back once the game is set up.
          </p>
        </article>
      </div>
    </main>
  );
}

function LivePlate() {
  return (
    <p className="wt-liveplate">
      <span className="wt-liveplate-k">Holiday</span>
      <span className="wt-liveplate-v">Live</span>
    </p>
  );
}
