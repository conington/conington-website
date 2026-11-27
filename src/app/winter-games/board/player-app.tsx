"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BoardView, Choice } from "@/lib/winter-board/logic";
import { ITEM_LABEL, ITEM_LINE, MAX_NAME_LENGTH } from "@/lib/winter-board/logic";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, useWinterName, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, useHydrated, usePlayerId, writePlayerId } from "./client";
import { elfPhase } from "./elf";
import { Reveal } from "./reveal";
import { SleighArt, TrackSvg } from "./track";
import { useBoard } from "./use-board";
import { useServerNow } from "./use-now";

/**
 * `autoJoin` is set by the one player link (/winter-games/play): a browser that
 * already saved a name joins straight away with that name and its saved color.
 */
export function BoardPlayerApp({ autoJoin = false }: { autoJoin?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply } = useBoard(playerId, hydrated);
  const me = view?.players.find((p) => p.id === playerId) ?? null;
  const joined = useCallback(
    (id: string, next: BoardView) => {
      writePlayerId(id);
      const piece = next.players.find((p) => p.id === id)?.tree;
      if (piece) writeWinterTree(piece);
      apply(next);
    },
    [apply],
  );
  const joining = useAutoJoin(autoJoin && hydrated, view, me != null, joined, setError);

  useEffect(() => {
    if (me?.tree) writeWinterTree(me.tree);
  }, [me?.tree]);

  return (
    <main className={`wb-player${view && me && playerId ? " is-game" : ""}`}>
      {!hydrated || (!view && !error) || joining ? <p className="wb-wait">{joining ? "Joining the race…" : "Loading the race…"}</p> : null}
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      {view && !me && !joining ? <JoinForm view={view} onJoined={joined} onError={setError} /> : null}
      {view && me && playerId ? <Cockpit view={view} playerId={playerId} onView={apply} onError={setError} /> : null}
    </main>
  );
}

const CHOICES: { choice: Choice; label: string }[] = [
  { choice: "up", label: "SPEED UP" },
  { choice: "hold", label: "HOLD" },
  { choice: "down", label: "SLOW DOWN" },
];

type PickBody = { choice?: Choice; useItem?: boolean; steer?: -1 | 1; throwAt?: string; duck?: true; vote?: string };

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 40 40" width="56" height="56" aria-hidden="true">
      <path d={dir === "left" ? "M26 6 L10 20 L26 34" : "M14 6 L30 20 L14 34"} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The player's whole screen. One main thing at a time: their stretch of road with the lane arrows
 * and the speed buttons. DUCK!, aiming a snowball and the elf vote take over only while they're live.
 */
function Cockpit({
  view,
  playerId,
  onView,
  onError,
}: {
  view: BoardView;
  playerId: string;
  onView: (view: BoardView) => void;
  onError: (message: string | null) => void;
}) {
  const now = useServerNow(view);
  const elf = elfPhase(view, now);
  const me = view.players.find((p) => p.id === playerId)!;
  const you = view.you;
  const [pending, setPending] = useState(false);
  const [aimingRound, setAimingRound] = useState<number | null>(null);
  const live = view.phase === "pick" && !pending;

  const send = (body: PickBody, quiet = false) => {
    if (!quiet) setPending(true);
    onError(null);
    void postJson<BoardView>("/api/winter-board/pick", { playerId, round: view.round, ...body })
      .then(onView)
      .catch((err: unknown) => onError(err instanceof Error ? err.message : "That didn't go through. Try again."))
      .finally(() => {
        if (!quiet) setPending(false);
      });
  };

  const incoming = view.throws.find((t) => t.to.id === playerId && !t.settled && !t.ducked && now < t.until);
  // A good duck gets its own big moment until just after the snowball sails past.
  const dodged = incoming ? null : view.throws.find((t) => t.to.id === playerId && t.ducked && now < t.until + DODGED_MS);
  const voting = elf?.voting && view.players.length > 1 ? elf : null;
  const aiming = aimingRound === view.round && view.phase === "pick" && you?.item === "snowball";
  const others = view.players.filter((p) => p.id !== playerId);
  const pool = voting ? view.players.filter((p) => voting.elf.eligible.includes(p.id)) : [];
  const throwAt = (id: string) => {
    setAimingRound(null);
    send({ throwAt: id });
  };
  // Keyboard shortcuts for laptop players (next to a Webex window): one key per main action.
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let done = true;
    if (incoming) {
      if (key === "d" || key === " ") send({ duck: true }, true);
      else done = false;
    } else if (voting || aiming) {
      const slot = PICK_KEYS.indexOf(key);
      const list = voting ? pool : others;
      if (slot >= 0 && slot < list.length) {
        if (voting) send({ vote: list[slot].id }, true);
        else if (!pending) throwAt(list[slot].id);
      } else if (aiming && key === "Escape") setAimingRound(null);
      else done = false;
    } else if (view.phase === "pick") {
      if (key === "ArrowLeft" && me.lane > 0) send({ steer: -1 }, true);
      else if (key === "ArrowRight" && me.lane < 2) send({ steer: 1 }, true);
      else if ((key === "ArrowUp" || key === "w") && live) send({ choice: "up" });
      else if (key === "h" && live) send({ choice: "hold" });
      else if ((key === "ArrowDown" || key === "s") && live) send({ choice: "down" });
      else if (key === "e" && live && you?.item) {
        if (you.item === "snowball") {
          if (others.length > 0) setAimingRound(view.round);
        } else send({ useItem: !you.using });
      } else done = false;
    } else done = false;
    if (done) e.preventDefault();
  };
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;

  if (incoming) {
    return (
      <div className="wb-cockpit is-takeover">
        <button type="button" className="wb-duck-btn" onClick={() => send({ duck: true }, true)}>
          DUCK!
        </button>
        <p className="wb-takeover-line">{incoming.from.name} threw a snowball at you!</p>
        <p className="wb-keys">Click DUCK! or press <kbd>D</kbd> or <kbd>Space</kbd></p>
      </div>
    );
  }

  if (dodged) {
    return (
      <div className="wb-cockpit is-takeover is-dodged" role="status" aria-live="assertive">
        <p className="wb-dodged-title">DUCKED!</p>
        <p className="wb-takeover-line">Missed you! {dodged.from.name}&apos;s snowball flew right over.</p>
      </div>
    );
  }

  if (voting) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">ELF VOTE!</p>
        <p className="wb-takeover-line">
          Who should the elf shove back? <strong className="wb-countdown">{voting.secondsLeft}</strong>
        </p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus targets={pool.map((p) => p.id)} onTarget={(id) => send({ vote: id }, true)} className="wb-track-player" />
        </div>
        <div className="wb-name-grid" role="group" aria-label="Vote for a sleigh">
          {pool.map((p, i) => (
            <button key={p.id} type="button" className={`wb-name-btn${you?.vote === p.id ? " is-on" : ""}`} aria-pressed={you?.vote === p.id} onClick={() => send({ vote: p.id }, true)}>
              {i < PICK_KEYS.length ? <kbd className="wb-key">{PICK_KEYS[i]}</kbd> : null}
              {p.id === playerId ? `${p.name} (you)` : p.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (aiming) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">AIM!</p>
        <p className="wb-takeover-line">Click a sleigh or a name to hit it with your snowball.</p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus targets={others.map((p) => p.id)} onTarget={throwAt} className="wb-track-player" />
        </div>
        <div className="wb-name-grid" role="group" aria-label="Pick a sleigh to hit">
          {others.map((p, i) => (
            <button key={p.id} type="button" className="wb-name-btn" disabled={pending} onClick={() => throwAt(p.id)}>
              {i < PICK_KEYS.length ? <kbd className="wb-key">{PICK_KEYS[i]}</kbd> : null}
              {p.name}
            </button>
          ))}
        </div>
        <button type="button" className="wb-mini wb-cancel" onClick={() => setAimingRound(null)}>
          Keep it for later <kbd className="wb-key">Esc</kbd>
        </button>
      </div>
    );
  }

  return (
    <div className="wb-cockpit">
      <div className="wb-drive">
        <div className="wb-mini-track">
          <TrackSvg view={view} now={now} meId={playerId} focus spotlightId={elf?.spotlightId ?? null} className="wb-track-player" />
          <Reveal view={view} now={now} elf={elf} compact />
        </div>
        <div className="wb-side">
          {view.phase !== "lobby" && you ? (
            <div className="wb-place">
              <p className="wb-place-line">
                Place <strong>{you.rank}</strong> of {view.players.length}
              </p>
              <div className="wb-progress" role="progressbar" aria-label="How far to the North Pole" aria-valuemin={0} aria-valuemax={view.track.length} aria-valuenow={Math.min(me.pos, view.track.length)}>
                <span style={{ width: `${Math.min(100, (me.pos / view.track.length) * 100).toFixed(1)}%` }} />
              </div>
            </div>
          ) : null}
          <div className="wb-steer-row">
            <button type="button" className="wb-steer-btn" aria-label="Steer left" disabled={view.phase !== "pick"} onClick={() => me.lane > 0 && send({ steer: -1 }, true)}>
              <Arrow dir="left" />
            </button>
            <span className="wb-steer-label" aria-hidden="true">STEER</span>
            <button type="button" className="wb-steer-btn" aria-label="Steer right" disabled={view.phase !== "pick"} onClick={() => me.lane < 2 && send({ steer: 1 }, true)}>
              <Arrow dir="right" />
            </button>
          </div>
          <p className="wb-speed" aria-live="polite">
            Speed <strong>{me.speed}</strong>
            <span className="wb-speed-dots" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`${n <= me.speed ? "is-on" : ""}${n >= 4 ? " is-hot" : ""}`} />
              ))}
            </span>
          </p>
        </div>
      </div>
      {view.phase === "lobby" ? <p className="wb-wait-line">You&apos;re in! The race starts soon.</p> : null}
      {view.phase === "won" ? (
        <p className="wb-wait-line">{winner?.id === playerId ? "You win! Merry Christmas!" : `${winner?.name ?? "Someone"} wins! You came ${ordinal(you?.rank ?? 0)}.`}</p>
      ) : null}
      {view.phase !== "lobby" && view.phase !== "won" ? (
        <>
          <div className="wb-choices" role="group" aria-label="Your speed this round">
            {CHOICES.map(({ choice, label }) => {
              const on = you?.pick === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  className={`wb-choice-btn is-${choice}${on ? " is-on" : ""}`}
                  aria-pressed={on}
                  disabled={!live}
                  onClick={() => send({ choice })}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {you?.item ? (
            <button
              type="button"
              className={`wb-item-btn${you.using ? " is-on" : ""}`}
              aria-pressed={you.using}
              disabled={!live || (you.item === "snowball" && others.length === 0)}
              onClick={() => (you.item === "snowball" ? setAimingRound(view.round) : send({ useItem: !you.using }))}
            >
              <span className="wb-item-name">{ITEM_LABEL[you.item]}</span>
              <span className="wb-item-line">{you.using ? "Ready! It goes when the round does." : ITEM_LINE[you.item]}</span>
            </button>
          ) : (
            <p className="wb-item-empty">Drive through a present to grab an item.</p>
          )}
          <p className="wb-keys" aria-label="Keyboard shortcuts">
            <kbd>&larr;</kbd><kbd>&rarr;</kbd> steer &middot; <kbd>&uarr;</kbd><kbd>H</kbd><kbd>&darr;</kbd> speed{you?.item ? <> &middot; <kbd>E</kbd> item</> : null} &middot; <kbd>D</kbd> duck
          </p>
        </>
      ) : null}
    </div>
  );
}

/** How long the big DUCKED! stays up after the snowball would have landed. */
const DODGED_MS = 900;

/** Keys for the name buttons while aiming or voting: 1 to 9, then 0, - and =. */
const PICK_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Joins once with the saved name and tree. If that fails (say the name is taken), the normal form shows with the reason. */
function useAutoJoin(
  enabled: boolean,
  view: BoardView | null,
  inGame: boolean,
  onJoined: (id: string, view: BoardView) => void,
  onError: (message: string | null) => void,
): boolean {
  const savedName = useWinterName();
  const tried = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (inGame) {
      tried.current = false;
      return;
    }
    if (!enabled || !view || tried.current || !savedName) return;
    tried.current = true;
    void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: savedName, tree: readWinterTree() })
      .then((result) => {
        setFailed(false);
        onJoined(result.playerId, result.view);
      })
      .catch((err: unknown) => {
        setFailed(true);
        onError(err instanceof Error ? err.message : "Could not join.");
      });
  }, [enabled, view, inGame, savedName, onJoined, onError]);
  return enabled && view != null && !inGame && Boolean(savedName) && !failed;
}

function JoinForm({
  view,
  onJoined,
  onError,
}: {
  view: BoardView;
  onJoined: (id: string, view: BoardView) => void;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(() => readWinterName());
  const [picked, setPicked] = useState<string | null>(() => readWinterTree());
  const [pending, setPending] = useState(false);
  const taken = useMemo(() => new Set(view.takenTrees), [view.takenTrees]);
  // Keep a free tree picked at all times, so one click on Join always works.
  const firstFree = TREES.find((tree) => !taken.has(tree.id))?.id ?? null;
  const choice = picked && !taken.has(picked) ? picked : firstFree;

  return (
    <form
      className="wb-join"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const clean = name.trim();
        if (!clean) {
          onError("Type your name first.");
          return;
        }
        setPending(true);
        onError(null);
        writeWinterName(clean);
        void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: clean, tree: choice })
          .then((result) => onJoined(result.playerId, result.view))
          .catch((err: unknown) => onError(err instanceof Error ? err.message : "Could not join."))
          .finally(() => setPending(false));
      }}
    >
      <h1 className="wb-join-title">Sleigh Kart</h1>
      <label className="wb-label" htmlFor="wb-name">
        Your name
      </label>
      <input
        id="wb-name"
        className="wb-input"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
        placeholder="Type your name"
      />
      <fieldset className="wb-pick">
        <legend className="wb-label">Pick your sleigh</legend>
        <div className="wb-pick-grid">
          {TREES.map((tree) => {
            const isTaken = taken.has(tree.id);
            const on = choice === tree.id;
            return (
              <button
                key={tree.id}
                type="button"
                className={`wb-pick-btn${on ? " is-on" : ""}`}
                aria-pressed={on}
                disabled={isTaken}
                aria-label={isTaken ? `${tree.label}, taken` : tree.label}
                title={isTaken ? `${tree.label} (taken)` : tree.label}
                onClick={() => setPicked(tree.id)}
              >
                <svg className={`wb-pick-sleigh${isTaken ? " is-dim" : ""}`} viewBox="-30 -20 60 36" width="56" height="34" aria-hidden="true">
                  <SleighArt treeId={tree.id} />
                </svg>
                <span className="wb-pick-name">{isTaken ? "Taken" : tree.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
        {!firstFree ? <p className="wb-note">Every color is taken, so you get a bonus color.</p> : null}
      </fieldset>
      <button className="wb-btn wb-btn-join" type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the race"}
      </button>
    </form>
  );
}
