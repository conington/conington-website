"use client";

import { useState, useSyncExternalStore } from "react";

import { dealCard, FREE_ID, isBingo, symbolLabel, validCard, type BingoCard } from "@/lib/winter-bingo/bingo";
import { BINGO_STORAGE_KEY } from "@/lib/winter-bingo/storage";

import { BingoIcon } from "./bingo-icons";

let snapshot: BingoCard | null = null;
const listeners = new Set<() => void>();

function readCard(): BingoCard {
  if (snapshot) return snapshot;
  try {
    const raw = localStorage.getItem(BINGO_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (validCard(parsed)) {
        snapshot = parsed;
        return parsed;
      }
    }
  } catch {
    // A broken save becomes a new card below.
  }
  snapshot = dealCard();
  localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(snapshot));
  return snapshot;
}

function writeCard(next: BingoCard) {
  snapshot = next;
  localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

/** The dauber dot: a clean round green stamp over the picture, so the label stays readable. */
function Dot() {
  return <span className="wg-dot" aria-hidden="true" />;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function BingoApp() {
  const card = useSyncExternalStore(subscribe, readCard, () => null);
  const [confirmNew, setConfirmNew] = useState(false);
  if (!card) return <p>Shuffling your card…</p>;
  const won = isBingo(card.marks);
  return (
    <>
      <h1 className="wg-bingo-title">BINGO</h1>
      <section className="wg-card">
        <p className="wg-bingo-rules">Click a picture to mark it. Click it again to take the mark off. Five in a line, across, down, or corner to corner, is bingo.</p>
        {won ? <p className="wg-bingo-banner" role="status">BINGO!</p> : null}
        <div className="wg-bingo">
          {card.cells.map((id, index) => {
            const free = id === FREE_ID;
            const marked = Boolean(card.marks[index]);
            const name = free ? "FREE" : symbolLabel(id);
            if (free) {
              return (
                <div key="free" className="wg-tile wg-tile-on" aria-label="Free. This space is already marked.">
                  <span className="wg-pic wg-pic-free">
                    <span className="wg-bingo-free">FREE</span>
                    <Dot />
                  </span>
                </div>
              );
            }
            return (
              <button
                key={`${id}-${index}`}
                type="button"
                className="wg-tile"
                aria-pressed={marked}
                aria-label={marked ? `${name}, marked` : name}
                onClick={() => {
                  const current = readCard();
                  const marks = current.marks.map((item, itemIndex) => (itemIndex === index ? !item : item));
                  marks[12] = true;
                  writeCard({ cells: current.cells, marks });
                }}
              >
                <span className="wg-pic">
                  <BingoIcon id={id} />
                  {marked ? <Dot /> : null}
                </span>
                <span className="wg-bingo-label">{name}</span>
              </button>
            );
          })}
        </div>
        {confirmNew ? (
          <div className="wg-confirm">
            <p>Make a new card? This card and its marks will be thrown away.</p>
            <div className="wg-row">
              <button type="button" className="wg-btn ice" onClick={() => setConfirmNew(false)}>Keep this card</button>
              <button type="button" className="wg-btn wg-warn" onClick={() => { writeCard(dealCard()); setConfirmNew(false); }}>Yes, new card</button>
            </div>
          </div>
        ) : (
          <button type="button" className="wg-btn" onClick={() => setConfirmNew(true)}>New card</button>
        )}
      </section>
    </>
  );
}
