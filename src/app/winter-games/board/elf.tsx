"use client";

import { useEffect, useState } from "react";

import { ELF_SHUFFLE_MS, type BoardView, type ElfStrike } from "@/lib/winter-board/logic";
import { SPACES, VIEW_H } from "@/lib/winter-board/board";

export type ElfPhase = {
  elf: ElfStrike;
  /** Which tree the spotlight is on right now. */
  spotlightId: string;
  /** The shuffle is over: the tree slides and the result shows. */
  landed: boolean;
};

/**
 * Plays the elf out on this screen. The server sends when it struck and its own clock; this
 * ticks locally between polls so the spotlight hops smoothly.
 */
export function useElfPhase(view: BoardView | null): ElfPhase | null {
  const elf = view?.elf ?? null;
  const serverNow = view?.now ?? 0;
  const [estimate, setEstimate] = useState(0);
  useEffect(() => {
    if (!elf) return;
    const received = Date.now();
    const timer = window.setInterval(() => setEstimate(serverNow + (Date.now() - received)), 120);
    return () => window.clearInterval(timer);
  }, [elf, serverNow]);
  if (!elf || !view) return null;
  const now = Math.max(view.now, estimate);
  if (now >= elf.endsAt) return null;
  const elapsed = Math.max(0, now - elf.at);
  const landed = elapsed >= ELF_SHUFFLE_MS;
  const hops = elf.shuffle.length;
  const index = landed ? hops - 1 : Math.min(hops - 1, Math.floor((elapsed / ELF_SHUFFLE_MS) * hops));
  return { elf, spotlightId: elf.shuffle[index] ?? elf.target.id, landed };
}

/** A cheeky elf: red and green, pointy hat with a white bobble. */
export function ElfArt({ size = 200 }: { size?: number }) {
  return (
    <svg className="wb-elf-art" viewBox="0 0 200 240" width={size} height={size * 1.2} aria-hidden="true">
      {/* hat, bent over at the tip */}
      <path d="M52 92 C70 40 110 12 160 18 C140 30 132 52 150 92 Z" fill="#1a8f3c" stroke="#16121c" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="164" cy="20" r="14" fill="#ffffff" stroke="#16121c" strokeWidth="5" />
      <rect x="40" y="84" width="122" height="22" rx="11" fill="#e1063a" stroke="#16121c" strokeWidth="6" />
      {/* ears */}
      <path d="M44 128 L10 104 L46 148 Z" fill="#f0b9a0" stroke="#16121c" strokeWidth="5" strokeLinejoin="round" />
      <path d="M156 128 L190 104 L154 148 Z" fill="#f0b9a0" stroke="#16121c" strokeWidth="5" strokeLinejoin="round" />
      {/* face */}
      <ellipse cx="100" cy="140" rx="56" ry="46" fill="#f6c9b2" stroke="#16121c" strokeWidth="6" />
      <circle cx="74" cy="152" r="9" fill="#ff7a8a" opacity=".7" />
      <circle cx="126" cy="152" r="9" fill="#ff7a8a" opacity=".7" />
      {/* sly eyes and brows */}
      <path d="M70 124 L92 130" stroke="#16121c" strokeWidth="6" strokeLinecap="round" />
      <path d="M130 124 L108 130" stroke="#16121c" strokeWidth="6" strokeLinecap="round" />
      <circle cx="82" cy="140" r="6" fill="#16121c" />
      <circle cx="118" cy="140" r="6" fill="#16121c" />
      {/* grin */}
      <path d="M76 160 C90 178 110 178 124 160 C112 168 88 168 76 160 Z" fill="#16121c" stroke="#16121c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M92 168 L96 174 L100 168" fill="#ffffff" />
      {/* collar and body */}
      <path d="M50 186 L70 178 L84 192 L100 180 L116 192 L130 178 L150 186 L160 240 L40 240 Z" fill="#e1063a" stroke="#16121c" strokeWidth="6" strokeLinejoin="round" />
      <path d="M62 200 L100 214 L138 200" fill="none" stroke="#1a8f3c" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

/** The elf pops up from the bottom with its line, then the result shows in the Grinch pop-up style. */
export function ElfOverlay({ phase, compact = false }: { phase: ElfPhase | null; compact?: boolean }) {
  if (!phase) return null;
  const { elf, landed } = phase;
  return (
    <div className={`wb-elf${compact ? " is-compact" : ""}`} role="status" aria-live="assertive">
      <div className="wb-elf-pop">
        {compact || !landed ? <p className="wb-elf-bubble">Hee hee! Mischief time!</p> : null}
        <ElfArt size={compact ? 92 : 170} />
      </div>
      {landed ? (
        <div className={`wb-elf-resultwrap${!compact && (SPACES[elf.to]?.y ?? VIEW_H) < VIEW_H / 2 ? " is-low" : ""}`}>
          <p className="wb-popup wb-popup-steal wb-elf-result">
            <span className="wb-popup-title">{elf.text}</span>
          </p>
        </div>
      ) : compact ? (
        <p className="wb-elf-hunt">Who will it be?</p>
      ) : null}
    </div>
  );
}
