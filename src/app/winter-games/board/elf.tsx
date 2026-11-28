"use client";

import { LATE_VOTE_MS, type BoardView, type ElfStrike } from "@/lib/winter-board/logic";

/** The vote buttons stay up a moment past zero; the server still counts a click that arrives in LATE_VOTE_MS. */
const VOTE_BUTTONS_EXTRA_MS = Math.min(200, LATE_VOTE_MS / 4);

export type ElfPhase = {
  elf: ElfStrike;
  /** Still voting: everyone picks a sleigh for the elf to shove. */
  voting: boolean;
  /** Seconds left to vote. */
  secondsLeft: number;
  /** Votes per sleigh so far. */
  counts: Map<string, number>;
  /** Which sleigh the spotlight is on: the leader of the vote, then the shoved sleigh. */
  spotlightId: string | null;
  /** The vote is over: the sleigh slides and the result shows. */
  landed: boolean;
};

/** Plays the elf out on this screen from the server's times and a local clock estimate. */
export function elfPhase(view: BoardView | null, now: number): ElfPhase | null {
  const elf = view?.elf ?? null;
  if (!elf) return null;
  const counts = new Map<string, number>();
  for (const id of Object.values(elf.votes)) counts.set(id, (counts.get(id) ?? 0) + 1);
  if (elf.target) {
    if (now >= elf.endsAt) return null;
    return { elf, voting: false, secondsLeft: 0, counts, spotlightId: elf.target.id, landed: true };
  }
  let lead: string | null = null;
  for (const [id, n] of counts) if (!lead || n > (counts.get(lead) ?? 0)) lead = id;
  const secondsLeft = Math.max(0, Math.ceil((elf.voteEndsAt - now) / 1000));
  return { elf, voting: now < elf.voteEndsAt + VOTE_BUTTONS_EXTRA_MS, secondsLeft, counts, spotlightId: lead, landed: false };
}

/** A cheeky elf: red and green, pointy hat with a white bobble. */
export function ElfArt({ size = 200 }: { size?: number }) {
  return (
    <svg className="wb-elf-art" viewBox="0 0 200 240" width={size} height={size * 1.2} aria-hidden="true">
      <path d="M52 92 C70 40 110 12 160 18 C140 30 132 52 150 92 Z" fill="#1a8f3c" stroke="#16121c" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="164" cy="20" r="14" fill="#ffffff" stroke="#16121c" strokeWidth="5" />
      <rect x="40" y="84" width="122" height="22" rx="11" fill="#e1063a" stroke="#16121c" strokeWidth="6" />
      <path d="M44 128 L10 104 L46 148 Z" fill="#f0b9a0" stroke="#16121c" strokeWidth="5" strokeLinejoin="round" />
      <path d="M156 128 L190 104 L154 148 Z" fill="#f0b9a0" stroke="#16121c" strokeWidth="5" strokeLinejoin="round" />
      <ellipse cx="100" cy="140" rx="56" ry="46" fill="#f6c9b2" stroke="#16121c" strokeWidth="6" />
      <circle cx="74" cy="152" r="9" fill="#ff7a8a" opacity=".7" />
      <circle cx="126" cy="152" r="9" fill="#ff7a8a" opacity=".7" />
      <path d="M70 124 L92 130" stroke="#16121c" strokeWidth="6" strokeLinecap="round" />
      <path d="M130 124 L108 130" stroke="#16121c" strokeWidth="6" strokeLinecap="round" />
      <circle cx="82" cy="140" r="6" fill="#16121c" />
      <circle cx="118" cy="140" r="6" fill="#16121c" />
      <path d="M76 160 C90 178 110 178 124 160 C112 168 88 168 76 160 Z" fill="#16121c" stroke="#16121c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M92 168 L96 174 L100 168" fill="#ffffff" />
      <path d="M50 186 L70 178 L84 192 L100 180 L116 192 L130 178 L150 186 L160 240 L40 240 Z" fill="#e1063a" stroke="#16121c" strokeWidth="6" strokeLinejoin="round" />
      <path d="M62 200 L100 214 L138 200" fill="none" stroke="#1a8f3c" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}
