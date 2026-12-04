"use client";

import { TRACK_KEY } from "@/lib/winter-board/board";
import { FEED_HOLD_MS, isFeedAbout, type FeedItem, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";
import { Coal, ElfThief, FinishMark, Hazard, Present, ShortcutIcon, SnowballIcon, Trap } from "./track";

function KeyIcon({ kind }: { kind: string }) {
  if (kind === "present") return <Present x={0} y={0} />;
  if (kind === "shortcut") return <ShortcutIcon x={0} y={0} />;
  if (kind === "ice") return <Hazard kind="ice" x={0} y={0} />;
  if (kind === "drift") return <Hazard kind="drift" x={0} y={0} />;
  if (kind === "coal") return <Coal x={0} y={0} />;
  if (kind === "trap") return <Trap x={0} y={0} />;
  if (kind === "snowball") return <SnowballIcon x={0} y={0} />;
  if (kind === "elf") return <ElfThief x={0} y={0} />;
  return <FinishMark x={0} y={0} />;
}

/** Same tile art as the board, with one or two plain words. */
export function TrackKey() {
  return (
    <div className="wb-track-key" aria-label="What&apos;s on the track">
      <p className="wb-track-key-title">What&apos;s on the track</p>
      <div className="wb-track-key-row">
        {TRACK_KEY.map((item) => (
          <div key={item.kind} className="wb-track-key-item">
            <svg viewBox="-24 -22 48 44" className="wb-track-key-icon" aria-hidden="true">
              <KeyIcon kind={item.kind} />
            </svg>
            <span className="wb-track-key-copy">
              <strong>{item.label}</strong>
              {item.words ? <em>{item.words}</em> : null}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function isAbout(item: FeedItem, youId: string | null | undefined): boolean {
  return isFeedAbout(item, youId);
}

function Dot({ tree }: { tree: string }) {
  return <span className="wb-feed-dot" style={{ background: treeById(tree).body }} aria-hidden="true" />;
}

function Line({ item }: { item: FeedItem }) {
  return (
    <p className="wb-feed-line">
      <Dot tree={item.tree} />
      <span>{item.text}</span>
    </p>
  );
}

/** Other racers' events. Laptop: newest 3, held. Phone: one line, about 4 seconds each. */
export function NewsFeed({
  items,
  now,
  youId,
}: {
  items: FeedItem[];
  now: number;
  youId?: string | null;
}) {
  // A line joins the feed only after its spotlight card has played, so it never spoils the card.
  const others = items.filter((item) => !isAbout(item, youId) && now >= (item.showAt ?? item.at));
  if (!others.length) return null;
  const queue = others.slice(-8);
  const newest = queue[queue.length - 1]!;
  let phoneItem = newest;
  const since = now - (newest.showAt ?? newest.at);
  if (since >= FEED_HOLD_MS && queue.length > 1) {
    const idx = Math.floor(since / FEED_HOLD_MS) % queue.length;
    phoneItem = queue[queue.length - 1 - idx] ?? newest;
  }
  return (
    <>
      <div className="wb-feed wb-feed-laptop" role="status" aria-live="polite" data-feed="laptop">
        {others.slice(-3).map((item, i) => (
          <Line key={`${item.at}-${item.text}-${i}`} item={item} />
        ))}
      </div>
      <div className="wb-feed is-phone wb-feed-phone" role="status" aria-live="polite" data-feed="phone">
        <Line item={phoneItem} />
      </div>
    </>
  );
}

export function JokeLine({ view }: { view: BoardView }) {
  if (!view.joke) return null;
  return (
    <div className="wb-joke" role="status">
      <p className="wb-joke-q">{view.joke.q}</p>
      <p className="wb-joke-a">{view.joke.a}</p>
    </div>
  );
}

export function RaceOver({ view }: { view: BoardView }) {
  const places = ["1st", "2nd", "3rd"];
  const podium = view.podium ?? [];
  return (
    <div className="wb-raceover" role="status" aria-live="assertive" data-testid="wb-raceover">
      <div className="wb-raceover-card">
        <p className="wb-raceover-title">Race over</p>
        <p className="wb-raceover-line">{view.result?.line ?? "Merry Christmas!"}</p>
        <ol className="wb-podium">
          {podium.map((p, i) => (
            <li key={p.id} className={`wb-podium-place is-${i + 1}`}>
              <span className="wb-podium-rank">{places[i]}</span>
              <Dot tree={p.tree} />
              <span className="wb-podium-name">{p.name}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

