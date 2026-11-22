import Link from "next/link";

export function NotReady() {
  return (
    <main className="wd-shell">
      <article className="wd-sheet" data-surface="book">
        <Link className="wd-back" href="/winter-games">
          ← All Winter Games
        </Link>
        <p className="wd-kicker">Not ready</p>
        <h1 className="wd-title">The desk isn&apos;t set up yet</h1>
        <p className="wd-lede">Check back once the host has finished setting it up.</p>
      </article>
    </main>
  );
}
