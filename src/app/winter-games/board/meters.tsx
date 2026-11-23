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

/** The game clock line for the host: set it before the first roll, then a countdown, then the final round. */
export function ClockLine({ view, busy, onMinutes }: { view: BoardView; busy: boolean; onMinutes: (minutes: number) => void }) {
  if (view.phase === "won") return null;
  if (view.finalLeft) {
    return (
      <p className="wb-clock is-final" role="status">
        <strong>Final round!</strong> Still to play: {view.finalLeft.join(", ") || "nobody"}
      </p>
    );
  }
  if (view.clock.endsAt == null) {
    const m = view.clock.minutes;
    return (
      <p className="wb-clock">
        <span>Game clock</span>
        <button type="button" className="wb-mini" disabled={busy || m <= 5} onClick={() => onMinutes(Math.max(5, m - 5))} aria-label="5 minutes less">
          -5
        </button>
        <strong>{m} min</strong>
        <button type="button" className="wb-mini" disabled={busy || m >= 90} onClick={() => onMinutes(Math.min(90, m + 5))} aria-label="5 minutes more">
          +5
        </button>
        <span className="wb-clock-note">Starts on the first roll.</span>
      </p>
    );
  }
  return (
    <p className="wb-clock" role="timer">
      <span>Time left</span> <strong>{mmss(view.clock.endsAt - view.now)}</strong>
    </p>
  );
}
