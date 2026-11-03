import Link from "next/link";

import { ShowMast } from "./decorations";

export function NotReady() {
  return (
    <main className="ft-shell">
      <div className="ft-frame">
        <article className="ft-desk">
          <p className="ft-back">
            <Link href="/fall-fest">← Back to Fall Fest</Link>
          </p>
          <ShowMast eyebrow="Please stand by" plate={<LivePlate />} />
          <h1 className="ft-title">The booth is dark</h1>
          <p className="ft-lede">
            The scoreboard isn&apos;t connected. Check back once the booth is set up.
          </p>
        </article>
      </div>
    </main>
  );
}

function LivePlate() {
  return (
    <p className="ft-liveplate">
      <span className="ft-liveplate-k">Studio</span>
      <span className="ft-liveplate-v">Live</span>
    </p>
  );
}
