"use client";

import { MOVE_MS, REVEAL_MS, THROW_SHOW_MS, type BoardView } from "@/lib/winter-board/logic";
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
          <p className="wb-reveal-line">{elf.landed ? elf.elf.text : "Click a sleigh on your screen. Most votes gets shoved back!"}</p>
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
export function ThrowBanner({ view, now }: { view: BoardView; now: number }) {
  const shown = view.throws.filter((t) => now >= t.at && now < t.until + THROW_SHOW_MS);
  const t = shown[shown.length - 1];
  if (!t) return null;
  const flying = now < t.until;
  const hit = !flying && !t.ducked;
  const title = flying ? "SNOWBALL!" : hit ? "SPLAT!" : "DUCKED!";
  const line = flying
    ? `${t.from.name} threw at ${t.to.name}!`
    : hit
      ? `${t.from.name} HIT ${t.to.name}! Down 2 speed.`
      : `${t.to.name} dodged ${t.from.name}'s snowball!`;
  return (
    <div className={`wb-throw-banner${flying ? " is-flying" : hit ? " is-hit" : " is-ducked"}`} role="status" aria-live="assertive">
      <p className="wb-throw-title">{title}</p>
      <p className="wb-throw-line">{line}</p>
    </div>
  );
}
