"use client";

import { MOVE_MS, REVEAL_MS, ROUND_MS, type BoardView } from "@/lib/winter-board/logic";
import { treeById } from "@/lib/winter-board/trees";

/** How long each beat of the 3, 2, 1, GO countdown shows. */
const COUNT_STEP = 900;

/** A big 3, 2, 1, GO over the track at the very start of the race, and never again. */
export function StartCountdown({ view, now }: { view: BoardView; now: number }) {
  if (view.phase !== "pick" || view.round !== 1 || view.roundEndsAt == null) return null;
  const elapsed = ROUND_MS - (view.roundEndsAt - now);
  if (elapsed < 0 || elapsed >= COUNT_STEP * 4) return null;
  const step = Math.floor(elapsed / COUNT_STEP);
  return (
    <div className="wb-count" role="status" aria-live="assertive">
      <span key={step} className={`wb-count-word${step === 3 ? " is-go" : ""}`}>
        {["3", "2", "1", "GO!"][step]}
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

/** A slim ribbon across the top of the track: FINAL LAP for the last round, LEAD CHANGE when someone new takes the front. */
export function RaceBanner({ view, now }: { view: BoardView; now: number }) {
  if (view.phase === "pick" && view.finalLap) {
    return (
      <div className="wb-banner is-final" role="status">
        <span className="wb-banner-title">FINAL LAP</span>
        <span className="wb-banner-line">One more round. Farthest wins!</span>
      </div>
    );
  }
  const r = view.result;
  // The NEW LEADER and FINAL LAP cards already say it; the ribbon covers rounds where another card shows.
  if (!r || view.phase !== "show" || r.kind === "lead" || r.kind === "final" || r.moves.length < 2) return null;
  const since = now - r.at;
  if (since < MOVE_MS * 0.7 || since > MOVE_MS + REVEAL_MS + 1200) return null;
  const before = soleLeader(r.moves, "from");
  const after = soleLeader(r.moves, "to");
  if (!before || !after || before === after) return null;
  const name = view.players.find((p) => p.id === after)?.name;
  if (!name) return null;
  return (
    <div className="wb-banner is-lead" role="status">
      <span className="wb-banner-title">LEAD CHANGE</span>
      <span className="wb-banner-line">{name} takes the lead</span>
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
