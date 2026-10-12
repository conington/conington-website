"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { MAX_NAME_LENGTH, PLAYER_POLL_MS } from "@/lib/bingo/constants";
import { useFallFestName, writeFallFestName } from "@/lib/fall-fest/player-name";
import { hasReadyLine } from "@/lib/bingo/lines";
import { BINGO_CONFIRMED_MESSAGE, HOW_TO_PLAY } from "@/lib/bingo/messages";
import type { ClaimResponse, PlayerCell, PlayerView } from "@/lib/bingo/view-types";
import {
  cacheToView,
  clearSeatCache,
  getJson,
  postJson,
  useHydrated,
  usePlayerId,
  useSeatCache,
  writeSeatCache,
  writeStoredPlayerId,
  type SeatCache,
} from "./client";
import { Dauber } from "./decorations";

const COLUMNS = ["B", "I", "N", "G", "O"] as const;

/**
 * Optional breaks for long single words. The hyphen is a soft hyphen, so it
 * shows only when the square actually wraps. Jack-o'-Lantern keeps its real hyphens.
 */
const SOFT_BREAKS: Record<string, readonly [string, string]> = {
  Broomstick: ["Broom", "stick"],
  Cauldron: ["Caul", "dron"],
  Scarecrow: ["Scare", "crow"],
  Skeleton: ["Skele", "ton"],
  Tombstone: ["Tomb", "stone"],
  Werewolf: ["Were", "wolf"],
};

function displayWord(word: string): string {
  const parts = SOFT_BREAKS[word];
  if (!parts) return word;
  return `${parts[0]}\u00AD${parts[1]}`;
}

/** Center cell of the winning line. The stamp anchors there and runs along the line. */
function stampPlacement(line: string): { index: number; kind: string } {
  const row = /^Row ([1-5])$/.exec(line);
  if (row) {
    const number = Number(row[1]);
    return { index: (number - 1) * 5 + 2, kind: "row" };
  }
  const columns: Record<string, number> = { B: 10, I: 11, N: 12, G: 13, O: 14 };
  const column = /^Column ([BINGO])$/.exec(line);
  const columnIndex = column ? columns[column[1]] : undefined;
  if (columnIndex != null) return { index: columnIndex, kind: "col" };
  if (line === "Diagonal up") return { index: 12, kind: "up" };
  return { index: 12, kind: "down" };
}

/** Printed card number. Display only — derived from the seat id, not stored. */
function cardSerial(playerId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < playerId.length; i += 1) {
    hash ^= playerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return String(((hash >>> 0) % 900000) + 100000);
}

export function PlayerApp() {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const cache = useSeatCache();
  const { view, error, setError, apply, begin, end } = usePlayerPoll(playerId, hydrated);
  const seat = resolveSeat(hydrated, view, cache, playerId);
  const loading = !hydrated || (Boolean(playerId) && view == null && error == null && seat == null);
  const savedName = useFallFestName();
  const autoJoin = useSharedJoin(hydrated, loading, seat, savedName, playerId, apply, setError);
  const showName = hydrated && !loading && !seat && (!savedName || autoJoin.failed);

  return (
    <main className="bb-sheet">
      <header className="bb-mast">
        <div>
          <p className="bb-hall">Community Hall</p>
          <h1 className="bb-title">Spooky Bingo</h1>
        </div>
        {seat?.you && playerId ? <p className="bb-serial">No. {cardSerial(playerId)}</p> : <p className="bb-serial">All day</p>}
      </header>
      <p className="bb-how">{HOW_TO_PLAY}</p>
      {error ? (
        <p className="bb-error" role="alert">
          {error}
        </p>
      ) : null}
      {loading || (Boolean(savedName) && !autoJoin.failed && !seat) ? (
        <p className="bb-lede">Looking for your card…</p>
      ) : null}
      {showName ? (
        <JoinForm
          initialName={savedName}
          onJoined={(id, next) => {
            writeStoredPlayerId(id);
            writeSeatCache(next, id);
            apply(next);
          }}
          onError={setError}
        />
      ) : null}
      {seat?.you && playerId ? (
        <Card
          view={seat}
          playerId={playerId}
          onError={setError}
          onView={(next) => {
            if (next.you) writeSeatCache(next, playerId);
            apply(next);
          }}
          begin={begin}
          end={end}
        />
      ) : null}
    </main>
  );
}

const bingoJoinFlights = new Map<string, Promise<{ playerId: string; view: PlayerView }>>();

function useSharedJoin(
  hydrated: boolean,
  loading: boolean,
  seat: PlayerView | null,
  savedName: string,
  playerId: string | null,
  apply: (view: PlayerView) => void,
  setError: (message: string | null) => void,
) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hydrated || loading || seat || !savedName) return;
    let cancelled = false;
    const key = `${savedName}:${playerId ?? ""}`;
    let flight = bingoJoinFlights.get(key);
    if (!flight) {
      flight = postJson<{ playerId: string; view: PlayerView }>("/api/bingo/join", {
        name: savedName,
        ...(playerId ? { playerId } : {}),
      }).finally(() => {
        bingoJoinFlights.delete(key);
      });
      bingoJoinFlights.set(key, flight);
    }
    void flight
      .then((result) => {
        if (cancelled) return;
        writeFallFestName(result.view.you?.name ?? savedName);
        writeStoredPlayerId(result.playerId);
        writeSeatCache(result.view, result.playerId);
        apply(result.view);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFailed(true);
        setError(err instanceof Error ? err.message : "That name didn't work.");
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, loading, seat, savedName, playerId, apply, setError]);

  return { failed };
}

function resolveSeat(
  hydrated: boolean,
  view: PlayerView | null,
  cache: SeatCache | null,
  playerId: string | null,
): PlayerView | null {
  if (!hydrated) return null;
  if (view?.you) return view;
  if (view && !view.you) return null;
  if (playerId && cache && cache.playerId === playerId) return cacheToView(cache);
  return null;
}

function usePlayerPoll(playerId: string | null, enabled: boolean) {
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(0);

  const apply = useCallback((next: PlayerView) => {
    setView((current) => {
      if (current && next.revision < current.revision) return current;
      return next;
    });
    setError(null);
  }, []);

  const begin = useCallback(() => {
    pending.current += 1;
  }, []);

  const end = useCallback(() => {
    pending.current = Math.max(0, pending.current - 1);
  }, []);

  useEffect(() => {
    if (!enabled || !playerId) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      if (pending.current > 0) {
        if (!cancelled) timer = window.setTimeout(() => void pull(), PLAYER_POLL_MS);
        return;
      }
      try {
        const next = await getJson<PlayerView>(`/api/bingo/state?playerId=${encodeURIComponent(playerId)}`);
        if (cancelled || pending.current > 0) return;
        if (next.you) writeSeatCache(next, playerId);
        else clearSeatCache();
        apply(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Having trouble reaching the booth. Retrying…");
        }
      } finally {
        if (!cancelled) {
          timer = window.setTimeout(() => void pull(), document.hidden ? 20_000 : PLAYER_POLL_MS);
        }
      }
    };
    void pull();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, playerId, apply]);

  return { view, error, setError, apply, begin, end };
}

function JoinForm({
  initialName,
  onJoined,
  onError,
}: {
  initialName: string;
  onJoined: (playerId: string, view: PlayerView) => void;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const storedId = usePlayerId();

  return (
    <form
      className="bb-form"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = name.trim().replace(/\s+/g, " ");
        if (!trimmed || pending) return;
        setPending(true);
        onError(null);
        void postJson<{ playerId: string; view: PlayerView }>("/api/bingo/join", {
          name: trimmed,
          ...(storedId ? { playerId: storedId } : {}),
        })
          .then((result) => {
            writeFallFestName(result.view.you?.name ?? trimmed);
            onJoined(result.playerId, result.view);
          })
          .catch((err: unknown) => {
            onError(err instanceof Error ? err.message : "That name didn't work.");
          })
          .finally(() => setPending(false));
      }}
    >
      <label className="bb-label" htmlFor="bingo-name">
        Enter your name
        <input
          id="bingo-name"
          className="bb-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          placeholder="Your name"
          autoFocus
          required
        />
      </label>
      <button className="bb-btn" type="submit" disabled={pending || name.trim().length === 0}>
        {pending ? "Continuing…" : "Continue"}
      </button>
    </form>
  );
}

function Card({
  view,
  playerId,
  onError,
  onView,
  begin,
  end,
}: {
  view: PlayerView;
  playerId: string;
  onError: (message: string | null) => void;
  onView: (view: PlayerView) => void;
  begin: () => void;
  end: () => void;
}) {
  const seat = view.you;
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!seat) return null;
  const lineReady = hasReadyLine(seat.cells);
  const won = seat.bingo != null;

  function toggle(cell: PlayerCell) {
    if (cell.free || pendingIndex != null || !seat) return;
    const nextMarked = !cell.marked;
    const cells = seat.cells.map((entry) => (entry.index === cell.index ? { ...entry, marked: nextMarked } : entry));
    onView({
      ...view,
      you: { ...seat, cells, lineReady: hasReadyLine(cells) },
    });
    setPendingIndex(cell.index);
    onError(null);
    begin();
    void postJson<{ view: PlayerView }>("/api/bingo/mark", {
      playerId,
      index: cell.index,
      marked: nextMarked,
    })
      .then((result) => onView(result.view))
      .catch((err: unknown) => {
        onView(view);
        onError(err instanceof Error ? err.message : "That square didn't save.");
      })
      .finally(() => {
        setPendingIndex(null);
        end();
      });
  }

  function claim() {
    if (!lineReady || won || claiming) return;
    setClaiming(true);
    onError(null);
    begin();
    void postJson<ClaimResponse>("/api/bingo/claim", { playerId })
      .then((result) => {
        onView(result.view);
        setNote(result.message);
        if (result.confirmed) setCelebrate(true);
      })
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "That claim didn't go through.");
      })
      .finally(() => {
        setClaiming(false);
        end();
      });
  }

  const stampClass = celebrate ? "bb-stamp bb-stamp-land" : "bb-stamp";
  const stamp = won && seat.bingo ? stampPlacement(seat.bingo.line) : null;

  return (
    <div className="bb-card-wrap">
      <p className="bb-player">
        Card for <strong>{seat.name}</strong>
      </p>
      <div className="bb-card">
        <div className="bb-grid" role="group" aria-label="Your bingo card">
          <div className="bb-heads" aria-hidden="true">
            {COLUMNS.map((letter) => (
              <span key={letter}>{letter}</span>
            ))}
          </div>
          {seat.cells.map((cell) =>
            cell.free ? (
              <div key={cell.index} className="bb-cell bb-free" role="img" aria-label="Free square">
                <Dauber index={cell.index} />
                <span className="bb-free-label">Free</span>
                {stamp?.index === cell.index ? (
                  <div className={`${stampClass} bb-stamp-${stamp.kind}`} aria-hidden="true">
                    BINGO!
                  </div>
                ) : null}
              </div>
            ) : (
              <button
                key={cell.index}
                type="button"
                className={cell.marked ? "bb-cell bb-marked" : "bb-cell"}
                aria-pressed={cell.marked}
                aria-label={`${cell.word ?? "Square"}, ${cell.marked ? "marked" : "not marked"}`}
                onClick={() => toggle(cell)}
              >
                {cell.marked ? <Dauber index={cell.index} /> : null}
                <span className="bb-cell-word" lang="en">
                  {displayWord(cell.word ?? "")}
                </span>
                {stamp?.index === cell.index ? (
                  <div className={`${stampClass} bb-stamp-${stamp.kind}`} aria-hidden="true">
                    BINGO!
                  </div>
                ) : null}
              </button>
            ),
          )}
        </div>
      </div>
      <button
        className={won ? "bb-bingo bb-bingo-won" : lineReady ? "bb-bingo bb-bingo-ready" : "bb-bingo"}
        type="button"
        disabled={!lineReady || won || claiming}
        onClick={claim}
      >
        {claiming ? "Checking…" : won ? "BINGO!" : "BINGO"}
      </button>
      {won ? (
        <p className="bb-win" role="status">
          {BINGO_CONFIRMED_MESSAGE}
        </p>
      ) : null}
      {note && !won ? (
        <p className="bb-note" role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}
