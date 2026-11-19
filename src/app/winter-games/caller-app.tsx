"use client";

import { useState, useSyncExternalStore } from "react";

import { BINGO_SYMBOLS, drawSymbol, symbolLabel, validCalled } from "@/lib/winter-games/bingo";
import { BINGO_CALLER_KEY } from "@/lib/winter-games/constants";

import { BingoIcon } from "./bingo-icons";

let snapshot: string[] | null = null;
const listeners = new Set<() => void>();

function readCalled(): string[] {
  if (snapshot) return snapshot;
  try {
    const raw = localStorage.getItem(BINGO_CALLER_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (validCalled(parsed)) {
        snapshot = parsed;
        return parsed;
      }
    }
  } catch {
    // A broken save starts the caller over.
  }
  snapshot = [];
  localStorage.setItem(BINGO_CALLER_KEY, JSON.stringify(snapshot));
  return snapshot;
}

function writeCalled(next: string[]) {
  snapshot = next;
  localStorage.setItem(BINGO_CALLER_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function CallerApp() {
  const called = useSyncExternalStore(subscribe, readCalled, () => null);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!called) return <p>Getting the caller ready…</p>;
  const latest = called[called.length - 1] ?? null;
  const finished = called.length >= BINGO_SYMBOLS.length;
  return (
    <>
      <h1 className="wg-bingo-title">BINGO</h1>
      <section className="wg-card">
        <p>Call the next picture. Players mark it on their own cards.</p>
        <div className="wg-call" aria-live="polite">
          {latest ? (
            <>
              <BingoIcon id={latest} />
              <p className="wg-call-name">{symbolLabel(latest)}</p>
            </>
          ) : (
            <p>Tap Call next.</p>
          )}
        </div>
        <div className="wg-row">
          <button
            type="button"
            className="wg-btn"
            disabled={finished}
            onClick={() => {
              const current = readCalled();
              const next = drawSymbol(current);
              if (next) writeCalled([...current, next]);
            }}
          >
            Call next
          </button>
          {confirmReset ? null : (
            <button type="button" className="wg-btn wg-warn" onClick={() => setConfirmReset(true)}>Start over</button>
          )}
        </div>
        {confirmReset ? (
          <div className="wg-confirm">
            <p>Start over? This clears every picture you have called.</p>
            <div className="wg-row">
              <button type="button" className="wg-btn ice" onClick={() => setConfirmReset(false)}>Keep going</button>
              <button type="button" className="wg-btn wg-warn" onClick={() => { writeCalled([]); setConfirmReset(false); }}>Yes, start over</button>
            </div>
          </div>
        ) : null}
        {finished ? <p>Every picture has been called.</p> : null}
        <h2 className="wg-called-head">Called so far</h2>
        {called.length === 0 ? <p>None yet.</p> : null}
        <div className="wg-called">
          {called.map((id) => (
            <div key={id} className="wg-tile">
              <BingoIcon id={id} />
              <span className="wg-bingo-label">{symbolLabel(id)}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
