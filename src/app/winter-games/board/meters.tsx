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
        <strong>Biggest bust:</strong> {bust ? `${bust.name}, snowed in with ${bust.total}` : "nobody got snowed in"}
      </li>
      <li>
        <strong>Grinchiest player:</strong>{" "}
        {grinch ? `${grinch.name}, ${grinch.count} ${grinch.count === 1 ? "gift" : "gifts"} stolen` : "nobody stole a thing"}
      </li>
    </ul>
  );
}
