"use client";

import { useSyncExternalStore } from "react";

import { completedLines, freshCard } from "@/lib/winter-games/bingo";
import { BINGO_STORAGE_KEY } from "@/lib/winter-games/constants";
import { LightStrand } from "./decorations";

type Card = { squares: string[]; marks: boolean[] };

let cardSnapshot: Card | null = null;

function loadCard(): Card {
  try {
    const raw = localStorage.getItem(BINGO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Card;
      if (Array.isArray(parsed.squares) && parsed.squares.length === 25 && Array.isArray(parsed.marks)) {
        parsed.marks[12] = true;
        return parsed;
      }
    }
  } catch {
    // Make a new card below.
  }
  const next = freshCard();
  localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(next));
  return next;
}

function subscribe(onChange: () => void) {
  window.addEventListener("winter-bingo", onChange);
  return () => window.removeEventListener("winter-bingo", onChange);
}

function getCard(): Card {
  cardSnapshot ??= loadCard();
  return cardSnapshot;
}

export function BingoApp() {
  const card = useSyncExternalStore(subscribe, getCard, () => null);
  if (!card) return <p>Shuffling your card…</p>;
  const lines = completedLines(card.marks);
  return (
    <section className="wg-card">
      <h1 className="wg-titlecard">Winter workday bingo</h1>
      <p>Mark the small winter moments you notice through the day. At the meeting, type your line count in the call chat.</p>
      <p aria-live="polite">Lines completed: {lines}</p>
      {lines > 0 ? <p className="wg-celebrate">Bingo</p> : null}
      <LightStrand />
      <div className="wg-bingo">
        {card.squares.map((square, index) => (
          <button
            key={`${square}-${index}`}
            type="button"
            aria-pressed={card.marks[index]}
            disabled={index === 12}
            onClick={() => {
              const marks = card.marks.map((marked, markIndex) => (markIndex === index ? !marked : marked));
              marks[12] = true;
              cardSnapshot = { squares: card.squares, marks };
              localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(cardSnapshot));
              window.dispatchEvent(new Event("winter-bingo"));
            }}
          >
            {square}
          </button>
        ))}
      </div>
    </section>
  );
}
