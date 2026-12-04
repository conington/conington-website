"use client";

import { EVENT_CARD_MS, EVENT_TITLE, eventLine, ROUND_MS, showMsFor, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";
import { useLeaving } from "./leave";

/** How long each beat of the 3, 2, 1, GO countdown shows. */
const COUNT_STEP = 900;

/** A big 3, 2, 1, GO over the track at the very start of the race, and never again. */
export function StartCountdown({ view, now }: { view: BoardView; now: number }) {
  const active = view.phase === "pick" && view.round === 1 && view.roundEndsAt != null;
  const elapsed = active ? ROUND_MS - (view.roundEndsAt! - now) : -1;
  const inWindow = elapsed >= 0 && elapsed < COUNT_STEP * 4;
  const step = inWindow ? Math.floor(elapsed / COUNT_STEP) : 3;
  const live = active && inWindow ? step : null;
  const { value: shown, leaving } = useLeaving(live, live == null ? null : String(live));
  if (shown == null) return null;
  return (
    <div className={`wb-count${leaving ? " is-out" : ""}`} role="status" aria-live="assertive">
      <span key={shown} className={`wb-count-word${shown === 3 ? " is-go" : ""}`}>
        {["3", "2", "1", "GO!"][shown]}
      </span>
    </div>
  );
}

/** The one sleigh ahead of everyone at `key`, or null on a tie. */
function soleLeader(moves: readonly { id: string; from: number; to: number }[], key: "from" | "to"): string | null {
  const best = Math.max(...moves.map((m) => m[key]));
  const top = moves.filter((m) => m[key] === best);
  return top.length === 1 ? top[0].id : null;
}

/** This round's surprise event card is up (the first 2 seconds of the round). */
export function eventCardUp(view: BoardView, now: number): boolean {
  const e = view.event;
  return !!e && view.phase === "pick" && e.round === view.round && now >= e.at && now < e.at + EVENT_CARD_MS;
}

/** Test-mode drops (SHIELD, FORK, …) that must show at once, not after the round ends. */
export function TestNotice({ view, now }: { view: BoardView; now: number }) {
  const n = view.notice && now < view.notice.until ? view.notice : null;
  const { value, leaving } = useLeaving(n, n ? `${n.title}-${n.until}` : null);
  if (!value) return null;
  return (
    <div className={`wb-event-card is-notice${leaving ? " is-out" : ""}`} role="status" aria-live="assertive">
      <p className="wb-event-title">{value.title}</p>
      <p className="wb-event-line">{value.line}</p>
    </div>
  );
}

/** The surprise event: one full-width card for 2 seconds as the round opens, with its one-line rule. */
export function EventCard({ view, now }: { view: BoardView; now: number }) {
  const e = eventCardUp(view, now) ? view.event : null;
  const { value: event, leaving } = useLeaving(e, e ? `${e.kind}-${e.round}` : null);
  if (!event) return null;
  return (
    <div className={`wb-event-card is-${event.kind}${leaving ? " is-out" : ""}`} role="status" aria-live="assertive">
      <p className="wb-event-title">{EVENT_TITLE[event.kind]}</p>
      <p className="wb-event-line">{eventLine(event)}</p>
    </div>
  );
}

/**
 * A slim ribbon across the top of the track: FINAL LAP for the last round; LEAD CHANGE when
 * someone new took the front. One big thing at a time: LEAD CHANGE waits until the round's card
 * is gone and shows as the next round opens (unless an event card has that moment).
 */
export function RaceBanner({ view, now }: { view: BoardView; now: number }) {
  let live: { cls: string; title: string; line: string } | null = null;
  if (!eventCardUp(view, now)) {
    if (view.phase === "pick" && view.finalLap) {
      live = { cls: "is-final", title: "FINAL LAP", line: "One more round. Farthest wins!" };
    } else {
      const r = view.result;
      // The NEW LEADER and FINAL LAP cards already say it; the ribbon covers rounds where another card shows.
      if (r && view.phase === "pick" && r.kind !== "lead" && r.kind !== "final" && r.moves.length >= 2 && view.round === r.round + 1) {
        const since = now - (r.at + showMsFor(r));
        if (since >= 0 && since <= 2000) {
          const before = soleLeader(r.moves, "from");
          const after = soleLeader(r.moves, "to");
          if (before && after && before !== after) {
            const name = view.players.find((p) => p.id === after)?.name;
            if (name) live = { cls: "is-lead", title: "LEAD CHANGE", line: `${name} takes the lead` };
          }
        }
      }
    }
  }
  const { value: banner, leaving } = useLeaving(live, live ? `${live.cls}-${live.title}` : null);
  if (!banner) return null;
  return (
    <div className={`wb-banner ${banner.cls}${leaving ? " is-out" : ""}`} role="status">
      <span className="wb-banner-title">{banner.title}</span>
      <span className="wb-banner-line">{banner.line}</span>
    </div>
  );
}

function Crown() {
  return (
    <svg className="wb-crown" viewBox="0 0 28 20" aria-label="Leader">
      <path d="M2 17 L4 5 L10 11 L14 2 L18 11 L24 5 L26 17 Z" fill="#ffffff" stroke="#0a1f4a" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="9" cy="14" r="2" fill="#e0103a" />
      <circle cx="14" cy="13" r="2" fill="#2f8fc4" />
      <circle cx="19" cy="14" r="2" fill="#1f9d55" />
    </svg>
  );
}

/** The top 3 in the corner of the sky, a crown on the leader. (All 12 would crowd the track at 1280x720.) */
export function Leaders({ view }: { view: BoardView }) {
  if (view.phase === "lobby" || view.players.length < 2) return null;
  const top = [...view.players].sort((a, b) => b.pos - a.pos || a.name.localeCompare(b.name)).slice(0, 3);
  return (
    <ol className="wb-leaders" aria-label="Top 3">
      {top.map((p, i) => (
        <li key={p.id}>
          <span className="wb-leaders-rank">{["1st", "2nd", "3rd"][i]}</span>
          <span className="wb-leaders-dot" style={{ background: treeById(p.tree).body }} />
          <span className="wb-leaders-name">{p.name}</span>
          {i === 0 ? <Crown /> : null}
        </li>
      ))}
    </ol>
  );
}
