"use client";

import { isYeti, MOVE_MS, REVEAL_MS, THROW_HOLD_MS, type BoardView } from "@/lib/winter-board/logic";
import { ElfArt, type ElfPhase } from "./elf";

/**
 * The 2 second full-screen moment at the end of each round (SPIN OUT!, BOOST!, the winner),
 * and the elf's visit. One headline, one line, then it's gone.
 */
export function Reveal({ view, now, elf, compact = false }: { view: BoardView; now: number; elf: ElfPhase | null; compact?: boolean }) {
  if (elf) {
    return (
      <div className={`wb-reveal is-elf${compact ? " is-compact" : ""}`} role="status" aria-live="assertive">
        <div className="wb-reveal-card">
          <ElfArt size={compact ? 90 : 150} />
          <p className="wb-reveal-title">{elf.landed ? "THE ELF!" : `ELF VOTE! ${elf.secondsLeft}`}</p>
          <p className="wb-reveal-line">{elf.landed ? elf.elf.text : "Click a sleigh on your screen. The sleigh with the most votes gets shoved back!"}</p>
          {!elf.landed && !compact ? <VoteTally view={view} elf={elf} /> : null}
        </div>
      </div>
    );
  }
  const r = view.result;
  if (!r) return null;
  const since = now - r.at;
  const showing = view.phase === "won" ? since >= MOVE_MS && since < MOVE_MS + REVEAL_MS : view.phase === "show" && since >= MOVE_MS && since < MOVE_MS + REVEAL_MS;
  if (!showing) return null;
  return (
    <div className={`wb-reveal is-${r.kind}${compact ? " is-compact" : ""}`} role="status" aria-live="assertive">
      <div className="wb-reveal-card">
        <p className="wb-reveal-title">{r.title}</p>
        <p className="wb-reveal-line">{r.line}</p>
      </div>
    </div>
  );
}

function VoteTally({ view, elf }: { view: BoardView; elf: ElfPhase }) {
  const rows = [...elf.counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, n]) => ({ name: view.players.find((p) => p.id === id)?.name ?? "?", n }));
  if (rows.length === 0) return <p className="wb-vote-tally">No votes yet</p>;
  return (
    <p className="wb-vote-tally">
      {rows.map((r) => (
        <span key={r.name}>
          {r.name} <strong>{r.n}</strong>
        </span>
      ))}
    </p>
  );
}

/** The big snowball moment on the host screen: who threw at whom, then HIT or DUCKED. */
export function ThrowBanner({ view, now, hidden = false }: { view: BoardView; now: number; hidden?: boolean }) {
  if (hidden) return null;
  // The yeti throws at everyone at once: one banner while they fly; the round's card tells who got hit.
  if (view.throws.some((t) => isYeti(t) && now >= t.at && now < t.until)) {
    return (
      <div className="wb-throw-banner is-flying" role="status" aria-live="assertive">
        <p className="wb-throw-title">THE YETI THROWS!</p>
        <p className="wb-throw-line">A snowball at every sleigh. Click DUCK!</p>
      </div>
    );
  }
  const shown = view.throws.filter((t) => !isYeti(t) && now >= t.at && now < t.until + THROW_HOLD_MS);
  const t = shown[shown.length - 1];
  if (!t) return null;
  if (now < t.until) {
    // In the air: a banner across the top, so the board stays visible underneath.
    return (
      <div className="wb-throw-banner is-flying" role="status" aria-live="assertive">
        <p className="wb-throw-title">SNOWBALL!</p>
        <p className="wb-throw-line">{`${t.from.name} threw at ${t.to.name}!`}</p>
      </div>
    );
  }
  // Landed: a big pop, the same size as NEW LEADER.
  if (t.shielded) {
    return (
      <div className="wb-reveal is-ducked" role="status" aria-live="assertive">
        <div className="wb-reveal-card">
          <p className="wb-reveal-title">SHIELD!</p>
          <p className="wb-reveal-line">{`${t.to.name}'s shield stopped ${t.from.name}'s snowball.`}</p>
        </div>
      </div>
    );
  }
  const hit = !t.ducked;
  return (
    <div className={`wb-reveal ${hit ? "is-hit" : "is-ducked"}`} role="status" aria-live="assertive">
      <div className="wb-reveal-card">
        <p className="wb-reveal-title">{hit ? `${t.to.name.toUpperCase()} GOT SNOWBALLED!` : "DUCKED!"}</p>
        <p className="wb-reveal-line">
          {hit ? `${t.from.name} hit ${t.to.name}! ${t.to.name} loses 2 speed.` : `${t.to.name} dodged ${t.from.name}'s snowball!`}
        </p>
      </div>
    </div>
  );
}
