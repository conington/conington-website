import type { BoardView } from "@/lib/winter-board/logic";

/** The running turn total. It fills up and shivers harder as the total grows. */
export function RiskMeter({ total, rolls, label, small = false }: { total: number; rolls: number[]; label: string; small?: boolean }) {
  const level = total >= 20 ? 3 : total >= 13 ? 2 : total >= 7 ? 1 : 0;
  const fill = Math.min(100, Math.round((total / 24) * 100));
  return (
    <div className={`wb-meter wb-meter-${level}${small ? " is-small" : ""}`} role="status" aria-label={`${label} ${total}`}>
      <div className="wb-meter-head">
        <span className="wb-meter-label">{label}</span>
        <span className="wb-meter-total" key={total}>
          {total}
        </span>
        <span className="wb-meter-rolls">{rolls.join(" + ")}</span>
      </div>
      <div className="wb-meter-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(6, fill)}%` }} />
      </div>
    </div>
  );
}

export function WinStats({ view }: { view: BoardView }) {
  const bust = view.stats.biggestBust;
  const grinch = view.stats.grinchiest;
  return (
    <ul className="wb-stats">
      <li>
        <strong>How it ended:</strong> {view.endReason === "gifts" && view.endNote ? `Time ran out. ${view.endNote}` : `${view.players.find((p) => p.id === view.winnerId)?.name ?? "The winner"} made it to the North Pole first.`}
      </li>
      <li>
        <strong>Biggest bust:</strong> {bust ? `${bust.name}, snowed in with ${bust.total}` : "nobody got snowed in"}
      </li>
      <li>
        <strong>Grinchiest player:</strong>{" "}
        {grinch ? `${grinch.name}, ${grinch.count} ${grinch.count === 1 ? "gift" : "gifts"} stolen` : "nobody stole a thing"}
      </li>
    </ul>
  );
}

function mmss(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** During the final round, who still has a last turn. */
export function FinalLine({ view }: { view: BoardView }) {
  if (view.phase === "won" || !view.finalLeft) return null;
  return (
    <p className="wb-clock is-final" role="status">
      <strong>Final round!</strong> Still to play: {view.finalLeft.join(", ") || "nobody"}
    </p>
  );
}

/** Seconds left for the player whose turn it is. The server acts for them at 0. */
export function TurnTimer({ view, mine = false }: { view: BoardView; mine?: boolean }) {
  if (view.turnDeadline == null) return null;
  const left = Math.max(0, Math.ceil((view.turnDeadline - view.now) / 1000));
  const fill = Math.max(0, Math.min(100, ((view.turnDeadline - view.now) / 20_000) * 100));
  return (
    <div className={`wb-turntimer${left <= 5 ? " is-low" : ""}${mine ? " is-mine" : ""}`} role="timer" aria-label={`${left} seconds left in this turn`}>
      <span className="wb-turntimer-n">{left}s</span>
      <span className="wb-turntimer-bar" aria-hidden="true">
        <span style={{ width: `${fill}%` }} />
      </span>
      {mine ? <span className="wb-turntimer-note">then the game stops for you</span> : null}
    </div>
  );
}

/** The big game clock for the host top bar. Red in the last 5 minutes. */
export function BigClock({ view, busy, onMinutes }: { view: BoardView; busy: boolean; onMinutes: (minutes: number) => void }) {
  if (view.phase === "won") return <p className="wb-bigclock is-done">Game over</p>;
  if (view.finalLeft) return <p className="wb-bigclock is-red" role="status">Final round!</p>;
  if (view.clock.endsAt == null) {
    const m = view.clock.minutes;
    return (
      <div className="wb-bigclock-set">
        <button type="button" className="wb-mini" disabled={busy || m <= 5} onClick={() => onMinutes(Math.max(5, m - 5))} aria-label="5 minutes less">
          -5
        </button>
        <div className="wb-bigclock-stack">
          <p className="wb-bigclock" aria-label={`Game clock ${m} minutes`}>
            {m}:00
          </p>
          <span className="wb-clock-note">Starts on the first roll</span>
        </div>
        <button type="button" className="wb-mini" disabled={busy || m >= 90} onClick={() => onMinutes(Math.min(90, m + 5))} aria-label="5 minutes more">
          +5
        </button>
      </div>
    );
  }
  const left = view.clock.endsAt - view.now;
  return (
    <p className={`wb-bigclock${left <= 5 * 60_000 ? " is-red" : ""}`} role="timer" aria-label="Time left">
      {mmss(left)}
    </p>
  );
}
