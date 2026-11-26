import type { BoardEvent } from "@/lib/winter-board/logic";

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export function Die({ value, size = 72 }: { value: number; size?: number }) {
  return (
    <svg className="wb-die" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Rolled a ${value}`}>
      <rect x="5" y="5" width="90" height="90" rx="18" fill="#fbf7f0" stroke="#16121c" strokeWidth="6" />
      {(PIPS[value] ?? []).map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="9" fill="#e1063a" />
      ))}
    </svg>
  );
}

/** The latest roll, what happened, and the joke if there was one. */
export function LastEvent({
  last,
  size = "big",
  hideJoke = false,
}: {
  last: BoardEvent | null;
  size?: "big" | "small";
  /** The player screen shows the joke in the punchline guess instead. */
  hideJoke?: boolean;
}) {
  if (!last) {
    return (
      <div className={`wb-last wb-last-${size}`} aria-live="polite">
        <p className="wb-last-text">No rolls yet.</p>
      </div>
    );
  }
  return (
    <div className={`wb-last wb-last-${size} wb-kind-${last.kind}`} aria-live="polite" key={last.seq}>
      <div className="wb-last-head">
        {last.roll != null ? <Die value={last.roll} size={size === "big" ? 76 : 52} /> : null}
        <p className="wb-last-text">
          {last.text}
          {last.byHost && last.roll != null ? <span className="wb-last-by"> (board rolled)</span> : null}
        </p>
      </div>
      {last.joke && !hideJoke ? (
        <div className="wb-joke">
          <p className="wb-joke-q">{last.joke.q}</p>
          {last.joke.a ? <p className="wb-joke-a">{last.joke.a}</p> : <p className="wb-joke-a is-wait">Pick the punchline on your screen!</p>}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The host's event box: at most 2 short lines, so it never pushes the player list off screen.
 * A joke shows the joke and its answer; anything else shows what happened. Hover shows it all.
 */
export function HostEvent({ last }: { last: BoardEvent | null }) {
  // Before the first roll there is nothing to say, and the rules need the room.
  if (!last) return null;
  const joke = last.joke;
  const answer = joke ? joke.a || "Pick the punchline on your screen!" : "";
  const full = joke ? `${joke.q} ${answer}` : last.text;
  return (
    <div className={`wb-hostevent wb-kind-${last.kind}`} aria-live="polite" key={last.seq} title={joke ? `${last.text} ${full}` : full}>
      <p className="wb-hostevent-text">
        {joke ? (
          <>
            <span className="wb-hostevent-q">{joke.q}</span> <span className="wb-hostevent-a">{answer}</span>
          </>
        ) : (
          last.text
        )}
      </p>
    </div>
  );
}
