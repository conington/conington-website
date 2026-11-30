"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import type { BoardView, Choice, Route } from "@/lib/winter-board/logic";
import { EVENT_TITLE, eventLine, ITEM_LABEL, ITEM_LINE, MAX_NAME_LENGTH, playerFieldTally } from "@/lib/winter-board/logic";
import type { Lane } from "@/lib/winter-board/board";
import { TREES } from "@/lib/winter-board/trees";
import { readWinterName, readWinterTree, writeWinterName, writeWinterTree } from "@/lib/winter-games/player-name";
import { postJson, readJoinedEpoch, readPlayerId, RequestError, useHydrated, usePlayerId, writeJoinedEpoch, writePlayerId } from "./client";
import { joinErrorMessage } from "./join-error";
import { elfPhase } from "./elf";
import { useLowFx } from "./low-fx";
import { Reveal } from "./reveal";
import { SleighArt, TrackSvg } from "./track";
import { useBoard } from "./use-board";
import { useServerNow } from "./use-now";

/**
 * `autoJoin` is set by the one player link (/winter-games/play): a browser that
 * already saved a name joins straight away with that name and its saved color,
 * once, when the page first loads.
 */
export function BoardPlayerApp({ autoJoin = false }: { autoJoin?: boolean } = {}) {
  const hydrated = useHydrated();
  const playerId = usePlayerId();
  const { view, error, setError, apply, refresh } = useBoard(playerId, hydrated);
  const [joinError, setJoinError] = useState<string | null>(null);
  const lowFx = useLowFx();
  const me = view?.players.find((p) => p.id === playerId) ?? null;
  const joined = useCallback(
    (id: string, next: BoardView) => {
      writePlayerId(id);
      writeJoinedEpoch(next.epoch ?? 0);
      const piece = next.players.find((p) => p.id === id)?.tree;
      if (piece) writeWinterTree(piece);
      setJoinError(null);
      apply(next, true);
    },
    [apply],
  );
  const joining = useAutoJoin(autoJoin && hydrated, view, me != null, joined, setJoinError);

  // A failed click stays up only briefly: the next successful poll already clears it,
  // and this catches the case where the board hasn't changed yet.
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 4000);
    return () => window.clearTimeout(timer);
  }, [error, setError]);

  useEffect(() => {
    if (me?.tree) writeWinterTree(me.tree);
  }, [me?.tree]);

  return (
    <main className={`wb-player${view && me && playerId ? " is-game" : ""}${lowFx ? " wb-lowfx" : ""}`} data-lowfx={lowFx ? "1" : "0"}>
      {!hydrated || (!view && !error) || joining ? <p className="wb-wait">{joining ? "Joining the race…" : "Loading the race…"}</p> : null}
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      {view && !me && !joining ? <JoinForm view={view} onJoined={joined} error={joinError} onError={setJoinError} /> : null}
      {view && me && playerId ? <Cockpit view={view} playerId={playerId} onView={(next) => apply(next, true)} onError={setError} refresh={refresh} /> : null}
    </main>
  );
}

const CHOICES: { choice: Choice; label: string }[] = [
  { choice: "up", label: "SPEED UP" },
  { choice: "hold", label: "HOLD" },
  { choice: "down", label: "SLOW DOWN" },
];

type PickBody = { round?: number; choice?: Choice; useItem?: boolean; lane?: Lane; route?: Route; throwAt?: string; duck?: true; vote?: string };
type Control = "choice" | "steer" | "route" | "item" | "throw" | "duck" | "vote";
/** What this player clicked for one round: shown at once, then confirmed by the server. */
type Plan = { choice?: Choice; lane?: Lane; arm?: boolean; route?: Route };

/**
 * A mouse or pen press counts the moment it goes DOWN (pressDown). If the screen re-renders under a held press
 * (a snowball arrives, DUCK! opens or closes), the browser may never send the click, and it must not be lost.
 * Touch and the keyboard still use the click (those buttons are never re-created). The flag lives on the
 * button itself, so the click that follows a handled press is skipped and never counts twice.
 */
function pressDown(e: PointerEvent<HTMLButtonElement>, act: () => void) {
  const button = e.currentTarget;
  if (e.pointerType !== "touch" && e.button === 0) {
    button.dataset.down = "1";
    act();
  } else delete button.dataset.down;
}
function pressClick(e: MouseEvent<HTMLButtonElement>, act: () => void) {
  const button = e.currentTarget;
  // (A keyboard click has detail 0 and always counts.)
  if (e.detail > 0 && button.dataset.down) {
    delete button.dataset.down;
    return;
  }
  act();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const clampLane = (lane: number) => Math.max(0, Math.min(2, lane)) as Lane;

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 40 40" width="56" height="56" aria-hidden="true">
      <path d={dir === "left" ? "M26 6 L10 20 L26 34" : "M14 6 L30 20 L14 34"} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Sends one move. Busy board or a wifi blip: tries again (never drops it). "That round is over":
 * fetches the board and sends it for the round that's open now, or answers "later" so the
 * caller holds it for the next round.
 */
function useDeliver(playerId: string, onView: (view: BoardView) => void, refresh: () => Promise<BoardView>) {
  return useCallback(
    async (body: PickBody): Promise<"ok" | "later"> => {
      let payload = body;
      for (let attempt = 0; attempt < 7; attempt += 1) {
        try {
          onView(await postJson<BoardView>("/api/winter-board/pick", { playerId, ...payload }));
          return "ok";
        } catch (err) {
          const status = err instanceof RequestError ? err.status : 0;
          const code = err instanceof RequestError ? err.code : null;
          if (status === 409 && code === "round" && payload.round !== undefined) {
            const fresh = await refresh().catch(() => null);
            if (fresh && fresh.phase === "pick" && fresh.round !== payload.round && fresh.roundEndsAt != null && fresh.roundEndsAt > fresh.now + 300) {
              payload = { ...payload, round: fresh.round };
              continue;
            }
            return "later";
          }
          if (status === 0 || status >= 500) {
            await sleep(Math.min(1600, 120 * 2 ** attempt));
            continue;
          }
          throw err;
        }
      }
      throw new Error("The board is busy. Click again in a second.");
    },
    [playerId, onView, refresh],
  );
}

/**
 * The player's whole screen. One main thing at a time: their stretch of road with the lane arrows
 * and the speed buttons. DUCK!, aiming a snowball and the elf vote take over only while they're live.
 * Every click shows at once. Clicks while the sleighs move are kept and sent when the next round opens.
 */
function Cockpit({
  view,
  playerId,
  onView,
  onError,
  refresh,
}: {
  view: BoardView;
  playerId: string;
  onView: (view: BoardView) => void;
  onError: (message: string | null) => void;
  refresh: () => Promise<BoardView>;
}) {
  const now = useServerNow(view);
  const elf = elfPhase(view, now);
  const me = view.players.find((p) => p.id === playerId)!;
  const you = view.you;
  // The round is open until its deadline on the server's clock, not until the next poll says so.
  const live = view.phase === "pick" && view.roundEndsAt != null && now < view.roundEndsAt;
  const inRace = view.phase === "pick" || view.phase === "show" || view.phase === "elf";
  const [mine, setMine] = useState<Plan & { round: number }>({ round: -1 });
  const [queued, setQueued] = useState<(Plan & { after: number }) | null>(null);
  const [flash, setFlash] = useState<-1 | 1 | null>(null);
  const [duckedId, setDuckedId] = useState<number | null>(null);
  const [myVote, setMyVote] = useState<{ elf: number; id: string } | null>(null);
  const [aimingRound, setAimingRound] = useState<number | null>(null);
  // Each click bumps its button (two alternating classes restart the squish every time).
  const [bumps, setBumps] = useState<Partial<Record<string, number>>>({});
  const bump = (key: string) => setBumps((b) => ({ ...b, [key]: (b[key] ?? 0) + 1 }));
  const bumpClass = (key: string) => (bumps[key] ? ` is-bump${(bumps[key] ?? 0) % 2}` : "");
  const chains = useRef<Partial<Record<Control, Promise<unknown>>>>({});
  const flashTimer = useRef(0);
  const deliver = useDeliver(playerId, onView, refresh);
  const thisRound = mine.round === view.round ? mine : null;
  const shownPick: Choice | null = queued?.choice ?? thisRound?.choice ?? you?.pick ?? null;
  const shownLane: Lane = queued?.lane ?? thisRound?.lane ?? me.lane;
  const armed = !!you?.using || !!thisRound?.arm || !!queued?.arm || you?.item === "shield";
  // At a fork this round: SHORTCUT or SAFE ROAD replaces steering.
  const atFork = !!you?.fork && view.phase === "pick";
  const shownRoute: Route | null = thisRound?.route ?? you?.route ?? null;

  const queue = useCallback((plan: Plan, after: number) => setQueued((q) => ({ ...q, ...plan, after: q?.after ?? after })), []);
  const forget = (key: keyof Plan, round: number) =>
    setMine((m) => {
      if (m.round !== round) return m;
      const next = { ...m };
      delete next[key];
      return next;
    });

  /** Runs one control's requests in click order. The button already shows the click; nothing waits on the server. */
  const run = useCallback(
    (control: Control, body: PickBody, onLater?: () => void, onFail?: () => void) => {
      onError(null);
      const job = (chains.current[control] ?? Promise.resolve())
        .then(() => deliver(body))
        .then((result) => {
          if (result === "later") onLater?.();
        })
        .catch((err: unknown) => {
          onFail?.();
          onError(err instanceof Error ? err.message : "That didn't go through. Click again.");
        });
      chains.current[control] = job;
    },
    [deliver, onError],
  );

  // Clicks made while the sleighs moved (or the elf was out) go the moment the next round opens.
  useEffect(() => {
    if (!queued || !live || view.round <= queued.after) return;
    const round = view.round;
    const timer = window.setTimeout(() => {
      setQueued(null);
      const body: PickBody = { round };
      if (queued.lane !== undefined && queued.lane !== me.lane) body.lane = queued.lane;
      if (queued.arm && you?.item && you.item !== "snowball" && !you.using) body.useItem = true;
      if (queued.choice) body.choice = queued.choice;
      if (queued.route && you?.fork) body.route = queued.route;
      setMine({ round, choice: queued.choice, lane: queued.lane, arm: body.useItem });
      if (Object.keys(body).length > 1) run("choice", body, () => queue({ choice: queued.choice, arm: queued.arm }, round));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [queued, live, view.round, me.lane, you?.item, you?.using, you?.fork, run, queue]);

  const pickSpeed = (choice: Choice) => {
    if (!inRace) return;
    bump(choice);
    if (!live) {
      queue({ choice }, view.round);
      return;
    }
    const round = view.round;
    setMine((m) => ({ ...(m.round === round ? m : { round }), choice }));
    // The speed click locks the round, so it carries this round's steer (and fork pick) with it:
    // a steer still on its way can never miss the round and slide into the next one.
    const body: PickBody = { round, choice };
    if (atFork) {
      if (shownRoute) body.route = shownRoute;
    } else if (shownLane !== me.lane) body.lane = shownLane;
    // (Too late for this round: the speed waits for the next one, the steer doesn't.)
    run("choice", body, () => queue({ choice }, round), () => forget("choice", round));
  };

  const atLeftEdge = shownLane === 0;
  const atRightEdge = shownLane === 2;
  const steerBy = (dir: -1 | 1) => {
    // The steer buttons show in the lobby too: a click there counts for round 1 (it used to do
    // nothing, so the first real click came seconds later, once the race had started).
    if (!inRace && view.phase !== "lobby") return;
    const lane = clampLane(shownLane + dir);
    // Already at the edge: that button is unavailable, so it never flashes LOCKED IN! for a move
    // that can't happen. The other button and the speed controls stay as they are.
    if (lane === shownLane) return;
    bump(dir < 0 ? "left" : "right");
    setFlash(dir);
    // (One timer: an older click's timer must not clear the tag a newer click just showed.)
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 700);
    if (!live) {
      queue({ lane }, view.round);
      return;
    }
    const round = view.round;
    setMine((m) => ({ ...(m.round === round ? m : { round }), lane }));
    // If this round closed before the request landed, keep the click for the next round
    // (a late click must never vanish). A hard failure rolls the optimistic lane back.
    run("steer", { round, lane }, () => { forget("lane", round); queue({ lane }, round); }, () => forget("lane", round));
  };

  const routeLocked = !!you?.routeLocked && (shownRoute === "short" || you?.route === "short");
  const pickRoute = (route: Route) => {
    if (!inRace) return;
    if (routeLocked && route === "safe") return;
    bump(route);
    if (!live || !atFork) {
      queue({ route }, view.round);
      return;
    }
    const round = view.round;
    setMine((m) => ({ ...(m.round === round ? m : { round }), route }));
    run("route", { round, route }, () => forget("route", round), () => forget("route", round));
  };

  const armItem = () => {
    if (!you?.item || !inRace) return;
    bump("item");
    if (you.item === "snowball") {
      // While the sleighs move, the aim screen opens as soon as the next round does.
      if (others.length > 0) setAimingRound(live ? view.round : view.round + 1);
      return;
    }
    if (armed || you.item === "shield") return;
    if (!live) {
      queue({ arm: true }, view.round);
      return;
    }
    const round = view.round;
    setMine((m) => ({ ...(m.round === round ? m : { round }), arm: true }));
    run("item", { round, useItem: true }, () => queue({ arm: true }, round), () => forget("arm", round));
  };

  const throwAt = (id: string) => {
    setAimingRound(null);
    run("throw", { round: view.round, throwAt: id }, () => onError("The round ended first. Your snowball is still yours: aim it next round."));
  };

  const incoming = view.throws.find((t) => t.to.id === playerId && !t.settled && !t.ducked && t.id !== duckedId && now >= t.at && now < t.until);
  // A good duck gets its own big moment until just after the snowball sails past.
  const dodged = incoming ? null : view.throws.find((t) => t.to.id === playerId && (t.ducked || t.id === duckedId) && now < t.until + DODGED_MS);
  const duckNow = () => {
    if (!incoming) return;
    const id = incoming.id;
    bump("duck");
    setDuckedId(id);
    run("duck", { duck: true }, undefined, () => setDuckedId((d) => (d === id ? null : d)));
  };
  const voting = elf?.voting && view.players.length > 1 ? elf : null;
  const shownVote = voting ? (myVote && myVote.elf === voting.elf.id ? myVote.id : you?.vote ?? null) : null;
  const vote = (id: string) => {
    if (!voting || id === playerId) return;
    bump(`vote-${id}`);
    setMyVote({ elf: voting.elf.id, id });
    run("vote", { vote: id });
  };
  const aiming = aimingRound === view.round && live && you?.item === "snowball";
  const aimQueued = aimingRound != null && aimingRound > view.round && you?.item === "snowball";
  // Who has locked in a speed this round, out of everyone in the room (same Y the host shows).
  // Mine counts the moment I click, even before the poll catches up.
  const { place, field: fieldSize, locked: lockedCount } = playerFieldTally(view, !!thisRound?.choice);
  const others = view.players.filter((p) => p.id !== playerId);
  // Nobody votes for their own sleigh: your ballot is everyone else the elf can shove.
  const pool = voting ? view.players.filter((p) => p.id !== playerId && voting.elf.eligible.includes(p.id)) : [];

  // My own sleigh where I just steered it, without waiting for the server.
  const shownView = useMemo(
    () => (shownLane === me.lane ? view : { ...view, players: view.players.map((p) => (p.id === playerId ? { ...p, lane: shownLane } : p)) }),
    [view, shownLane, me.lane, playerId],
  );

  // Keyboard shortcuts for laptop players (next to a Webex window): one key per main action.
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let done = true;
    if (incoming && (key === "d" || key === " ")) {
      duckNow();
    } else if (!incoming && (voting || aiming)) {
      const slot = PICK_KEYS.indexOf(key);
      const list = voting ? pool : others;
      if (slot >= 0 && slot < list.length) {
        if (voting) vote(list[slot].id);
        else throwAt(list[slot].id);
      } else if (aiming && key === "Escape") setAimingRound(null);
      else done = false;
    } else if (view.phase === "lobby" && (key === "ArrowLeft" || key === "ArrowRight")) {
      steerBy(key === "ArrowLeft" ? -1 : 1);
    } else if (view.phase === "elf") {
      done = false; // (The elf screen has nothing to steer.)
    } else if (inRace) {
      // (Steer and speed keys still work while a snowball is coming: only D or Space ducks.)
      if (key === "ArrowLeft" && atFork) pickRoute("short");
      else if (key === "ArrowRight" && atFork && !routeLocked) pickRoute("safe");
      else if (key === "ArrowLeft") steerBy(-1);
      else if (key === "ArrowRight") steerBy(1);
      else if (key === "ArrowUp" || key === "w") pickSpeed("up");
      else if (key === "h") pickSpeed("hold");
      else if (key === "ArrowDown" || key === "s") pickSpeed("down");
      else if (key === "e" && you?.item) armItem();
      else done = false;
    } else done = false;
    if (done) e.preventDefault();
  };
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const winner = view.winnerId ? view.players.find((p) => p.id === view.winnerId) : null;
  const roundEvent = view.event && view.event.round === view.round && view.phase === "pick" ? view.event : null;
  const notice = view.notice && now < view.notice.until ? view.notice : null;

  // DUCK! and DUCKED! sit on top of the little track. The steer, fork and speed buttons stay on screen
  // (the same elements, never re-created), so a click right before, during or after a snowball is never lost.
  const duckLayer = incoming ? (
    <div className="wb-duck-layer">
      <button type="button" className={`wb-duck-btn${bumpClass("duck")}`} onPointerDown={(e) => pressDown(e, () => duckNow())} onClick={(e) => pressClick(e, () => duckNow())}>
        <span className="wb-duck-word">DUCK!</span>
        <span className="wb-duck-from">{incoming.from.name} threw a snowball at you!</span>
        <span className="wb-duck-keys">Click, or press <kbd>D</kbd> or <kbd>Space</kbd></span>
      </button>
    </div>
  ) : dodged ? (
    <div className="wb-dodged-layer" role="status" aria-live="assertive">
      <p className="wb-dodged-title">DUCKED!</p>
      <p className="wb-takeover-line">Missed you! {dodged.from.name}&apos;s snowball flew right over.</p>
    </div>
  ) : null;

  // (A snowball coming at you always beats the elf vote and the aim screen.)
  if (voting && pool.length === 0 && !duckLayer) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">ELF VOTE!</p>
        <p className="wb-takeover-line">Watch the big screen. The elf is picking.</p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus className="wb-track-player" />
        </div>
      </div>
    );
  }
  if (voting && !duckLayer) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">ELF VOTE!</p>
        <p className="wb-takeover-line">
          Who should the elf shove back? <strong className="wb-countdown">{voting.secondsLeft}</strong>
        </p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus targets={pool.map((p) => p.id)} onTarget={vote} className="wb-track-player" />
        </div>
        <div className="wb-name-grid" role="group" aria-label="Vote for a sleigh">
          {pool.map((p, i) => (
            <button key={p.id} type="button" className={`wb-name-btn${shownVote === p.id ? " is-on" : ""}${bumpClass(`vote-${p.id}`)}`} aria-pressed={shownVote === p.id} onPointerDown={(e) => pressDown(e, () => vote(p.id))} onClick={(e) => pressClick(e, () => vote(p.id))}>
              {i < PICK_KEYS.length ? <kbd className="wb-key">{PICK_KEYS[i]}</kbd> : null}
              {p.name}
              {shownVote === p.id ? <span className="wb-picked-tag">LOCKED IN!</span> : null}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // The elf is shoving: nothing to steer or pick, so no steer controls or tags here.
  if (view.phase === "elf" && !voting && !duckLayer) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">ELF!</p>
        <p className="wb-takeover-line">Watch the big screen.</p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus className="wb-track-player" />
        </div>
      </div>
    );
  }

  if (aiming && !duckLayer) {
    return (
      <div className="wb-cockpit is-takeover">
        <p className="wb-takeover-title">AIM!</p>
        <p className="wb-takeover-line">Click a sleigh or a name to hit it with your snowball.</p>
        <div className="wb-mini-track is-small">
          <TrackSvg view={view} now={now} meId={playerId} focus targets={others.map((p) => p.id)} onTarget={throwAt} className="wb-track-player" />
        </div>
        <div className="wb-name-grid" role="group" aria-label="Pick a sleigh to hit">
          {others.map((p, i) => (
            <button key={p.id} type="button" className="wb-name-btn" onPointerDown={(e) => pressDown(e, () => throwAt(p.id))} onClick={(e) => pressClick(e, () => throwAt(p.id))}>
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
          <TrackSvg view={shownView} now={now} meId={playerId} focus spotlightId={elf?.spotlightId ?? null} className="wb-track-player" />
          <Reveal view={view} now={now} elf={elf} compact />
          {duckLayer}
        </div>
        <div className="wb-side">
          {view.phase !== "lobby" && you ? (
            <div className="wb-place">
              <p className="wb-place-line">
                Place <strong>{place}</strong> of {fieldSize}
                {view.phase === "pick" ? (
                  <span className="wb-locked-count" aria-live="polite">
                    {lockedCount} of {fieldSize} locked in
                  </span>
                ) : null}
              </p>
              <div className="wb-progress" role="progressbar" aria-label="How far to the North Pole" aria-valuemin={0} aria-valuemax={view.track.length} aria-valuenow={Math.min(me.pos, view.track.length)}>
                <span style={{ width: `${Math.min(100, (me.pos / view.track.length) * 100).toFixed(1)}%` }} />
              </div>
            </div>
          ) : null}
          {atFork ? (
            <div className="wb-fork-row" role="group" aria-label="Fork in the road">
              {(["short", "safe"] as const).map((route) => {
                const locked = routeLocked && route === "safe";
                return (
                <button
                  key={route}
                  type="button"
                  className={`wb-fork-btn is-${route}${shownRoute === route ? " is-on" : ""}${locked ? " is-locked" : ""}${bumpClass(route)}`}
                  aria-pressed={shownRoute === route}
                  aria-disabled={locked || undefined}
                  onPointerDown={(e) => pressDown(e, () => pickRoute(route))} onClick={(e) => pressClick(e, () => pickRoute(route))}
                >
                  {route === "short" ? "SHORTCUT" : "SAFE ROAD"}
                  {shownRoute === route ? <span className="wb-picked-tag">LOCKED IN!</span> : null}
                </button>
              ); })}
            </div>
          ) : (
          <div className="wb-steer-row">
            <button
              type="button"
              className={`wb-steer-btn${flash === -1 ? " is-on" : ""}${atLeftEdge ? " is-edge" : ""}${bumpClass("left")}`}
              aria-label={atLeftEdge ? "Steer left, already at the left edge" : "Steer left"}
              aria-disabled={atLeftEdge || undefined}
              onPointerDown={(e) => pressDown(e, () => steerBy(-1))} onClick={(e) => pressClick(e, () => steerBy(-1))}
            >
              <Arrow dir="left" />
              {flash === -1 ? <span className="wb-picked-tag">LOCKED IN!</span> : null}
            </button>
            <span className="wb-steer-label">
              STEER
              <span className="wb-lane-dots" role="img" aria-label={`Lane: ${["left", "middle", "right"][shownLane]}`}>
                {[0, 1, 2].map((l) => (
                  <span key={l} className={l === shownLane ? "is-on" : undefined} />
                ))}
              </span>
            </span>
            <button
              type="button"
              className={`wb-steer-btn${flash === 1 ? " is-on" : ""}${atRightEdge ? " is-edge" : ""}${bumpClass("right")}`}
              aria-label={atRightEdge ? "Steer right, already at the right edge" : "Steer right"}
              aria-disabled={atRightEdge || undefined}
              onPointerDown={(e) => pressDown(e, () => steerBy(1))} onClick={(e) => pressClick(e, () => steerBy(1))}
            >
              <Arrow dir="right" />
              {flash === 1 ? <span className="wb-picked-tag">LOCKED IN!</span> : null}
            </button>
          </div>
          )}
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
        <p className="wb-wait-line">{winner?.id === playerId ? "You win! Merry Christmas!" : `${winner?.name ?? "Someone"} wins! You came ${ordinal(you?.rank ?? 0)}. Merry Christmas!`}</p>
      ) : null}
      {inRace ? (
        <>
          <p className={`wb-howto${atFork || roundEvent || notice ? " is-twist" : ""}`}>
            {atFork
              ? "FORK! SHORTCUT is faster, but you might spin out."
              : notice
                ? `${notice.title} ${notice.line}`
                : roundEvent
                  ? `${EVENT_TITLE[roundEvent.kind]} ${eventLine(roundEvent)}`
                  : "Steer first, then pick your speed. First to the North Pole wins."}
          </p>
          <div className="wb-choices" role="group" aria-label="Your speed this round">
            {CHOICES.map(({ choice, label }) => {
              const on = shownPick === choice;
              const later = on && queued?.choice === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  className={`wb-choice-btn is-${choice}${on ? " is-on" : ""}${bumpClass(choice)}`}
                  aria-pressed={on}
                  onPointerDown={(e) => pressDown(e, () => pickSpeed(choice))} onClick={(e) => pressClick(e, () => pickSpeed(choice))}
                >
                  {label}
                  {on ? <span className="wb-picked-tag">{later ? "LOCKED IN! NEXT ROUND" : "LOCKED IN!"}</span> : null}
                </button>
              );
            })}
          </div>
          {you?.item ? (
            <button
              type="button"
              className={`wb-item-btn${armed || aimQueued ? " is-on" : ""}${bumpClass("item")}`}
              aria-pressed={armed || aimQueued}
              onPointerDown={(e) => pressDown(e, () => armItem())} onClick={(e) => pressClick(e, () => armItem())}
            >
              <span className="wb-item-name">{ITEM_LABEL[you.item]}</span>
              <span className="wb-item-line">
                {you.item === "shield" ? ITEM_LINE.shield : armed ? "Ready! It goes when the round does." : aimQueued ? "You aim as soon as the next round opens." : ITEM_LINE[you.item]}
              </span>
              {armed || aimQueued ? <span className="wb-picked-tag">{you.item === "shield" ? "ON" : "LOCKED IN!"}</span> : null}
            </button>
          ) : (
            <p className="wb-item-empty">Drive through a present to grab an item.</p>
          )}
          {live ? (
            <p className="wb-keys" aria-label="Keyboard shortcuts">
              <kbd>&larr;</kbd><kbd>&rarr;</kbd> {atFork ? "shortcut / safe road" : "steer"} &middot; <kbd>&uarr;</kbd><kbd>H</kbd><kbd>&darr;</kbd> speed{you?.item ? <> &middot; <kbd>E</kbd> item</> : null} &middot; <kbd>D</kbd> duck
            </p>
          ) : (
            <p className="wb-keys is-moving">Sleighs moving: your clicks count for the next round.</p>
          )}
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

/**
 * Joins once, when the page first loads, with the saved name and tree. Never again after that:
 * a player dropped by Reset room (or removed by the host) sees the join form instead of popping
 * straight back in. A browser whose saved player was in this same room and is gone was dropped,
 * so it doesn't rejoin on load either. If joining fails (say the name is taken), the form shows why.
 */
function useAutoJoin(
  enabled: boolean,
  view: BoardView | null,
  inGame: boolean,
  onJoined: (id: string, view: BoardView) => void,
  onError: (message: string | null) => void,
): boolean {
  const decided = useRef(false);
  const [state, setState] = useState<"deciding" | "joining" | "off">("deciding");
  const ready = enabled && view != null;
  const epoch = view?.epoch ?? 0;
  useEffect(() => {
    if (!ready || decided.current) return;
    const timer = window.setTimeout(() => {
      decided.current = true;
      const savedName = readWinterName();
      const droppedHere = readPlayerId() != null && readJoinedEpoch() === epoch;
      if (inGame || !savedName || droppedHere) {
        setState("off");
        return;
      }
      setState("joining");
      void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", {
        name: savedName,
        tree: readWinterTree(),
        playerId: readPlayerId() ?? undefined,
      })
        .then((result) => onJoined(result.playerId, result.view))
        .catch((err: unknown) => onError(joinErrorMessage(err)))
        .finally(() => setState("off"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready, epoch, inGame, onJoined, onError]);
  if (!enabled) return false;
  return state === "joining" || (state === "deciding" && view != null && !inGame && Boolean(readWinterName()));
}

function JoinForm({
  view,
  onJoined,
  error,
  onError,
}: {
  view: BoardView;
  onJoined: (id: string, view: BoardView) => void;
  error: string | null;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(() => readWinterName());
  const [picked, setPicked] = useState<string | null>(() => readWinterTree());
  const [pending, setPending] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const taken = useMemo(() => new Set(view.takenTrees), [view.takenTrees]);
  // Keep a free tree picked at all times, so one click on Join always works.
  const firstFree = TREES.find((tree) => !taken.has(tree.id))?.id ?? null;
  const choice = picked && !taken.has(picked) ? picked : firstFree;

  useEffect(() => {
    if (error) nameRef.current?.focus();
  }, [error]);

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
        if (choice) writeWinterTree(choice);
        void postJson<{ playerId: string; view: BoardView }>("/api/winter-board/join", { name: clean, tree: choice, playerId: readPlayerId() ?? undefined })
          .then((result) => onJoined(result.playerId, result.view))
          .catch((err: unknown) => onError(joinErrorMessage(err)))
          .finally(() => setPending(false));
      }}
    >
      <h1 className="wb-join-title">Sleigh Kart</h1>
      {error ? (
        <p className="wb-error" role="alert">
          {error}
        </p>
      ) : null}
      <label className="wb-label" htmlFor="wb-name">
        Your name
      </label>
      <input
        id="wb-name"
        ref={nameRef}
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
