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

// Three rough ink blots. Each square picks one and a tilt from its spot and
// picture, so the stamp looks hand-pressed but never jitters on re-render.
const BLOTS = [
  "M50 4c9 0 13 6 21 7s17 3 20 12-2 14 1 22 6 14 1 22-12 9-17 15-9 13-20 13-14-6-22-8-16-2-21-10 1-14-2-22-7-13-3-21 9-10 15-16 13-14 24-14z",
  "M48 3c10-1 16 5 24 9s15 6 18 15-1 13 2 21 3 16-3 23-13 8-19 14-10 12-21 11-13-7-21-10-15-4-19-12 0-15-3-23-5-14 0-22 11-8 17-14 14-11 24-12z",
  "M52 5c8 1 12 4 20 8s16 5 19 14-3 13 0 22 5 15-1 21-12 10-18 15-11 11-21 11-15-5-23-9-14-5-18-13 2-14-1-22-6-13-1-21 10-9 16-15 15-11 27-11z",
];

function stampFor(index: number, id: string): { path: string; tilt: number } {
  let hash = 2166136261;
  for (const ch of `${index}:${id}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const u = (hash >>> 0) / 4294967295;
  return { path: BLOTS[(hash >>> 0) % BLOTS.length], tilt: Math.round(u * 24 - 12) };
}

function Dauber({ index, id }: { index: number; id: string }) {
  const { path, tilt } = stampFor(index, id);
  const filterId = `wg-dauber-edge-${index}`;
  return (
    <svg className="wg-dauber" viewBox="0 0 100 100" aria-hidden="true" style={{ transform: `translate(-50%, -50%) rotate(${tilt}deg)` }}>
      <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed={index + 1} />
        <feDisplacementMap in="SourceGraphic" scale="7" />
      </filter>
      <path d={path} filter={`url(#${filterId})`} />
    </svg>
  );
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
                  <span className="wg-bingo-free">FREE</span>
                  <Dauber index={index} id={id} />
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
                <BingoIcon id={id} />
                <span className="wg-bingo-label">{name}</span>
                {marked ? <Dauber index={index} id={id} /> : null}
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
