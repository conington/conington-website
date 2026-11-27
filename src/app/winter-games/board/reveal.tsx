"use client";

import { MOVE_MS, REVEAL_MS, type BoardView } from "@/lib/winter-board/logic";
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
          <p className="wb-reveal-title">{elf.landed ? "THE ELF!" : "HEE HEE!"}</p>
          <p className="wb-reveal-line">{elf.landed ? elf.elf.text : "Mischief time! Who will it be?"}</p>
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
