import Link from "next/link";

export function NotReady() {
  return (
    <main className="md-shell">
      <article className="md-sheet" data-surface="book">
        <Link className="md-back" href="/fall-fest">
          ← Back to Fall Fest
        </Link>
        <p className="md-kicker">Not ready</p>
        <h1 className="md-title">The desk isn&apos;t set up yet</h1>
        <p className="md-lede">Check back once the host has finished setting it up.</p>
      </article>
    </main>
  );
}
