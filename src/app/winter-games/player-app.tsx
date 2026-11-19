"use client";

import { useCallback, useEffect, useState } from "react";

import { MAX_NAME_LENGTH, POLL_MS, TEAM_META, type TeamId } from "@/lib/winter-games/constants";
import type { PlayerView } from "@/lib/winter-games/views";
import { DrawPad } from "./draw-pad";
import { RaceBoard } from "./race-board";
import { clearPlayerSeat, getJson, postJson, useHydrated, usePlayerSeat, writePlayerSeat } from "./client";

export function PlayerApp() {
  const hydrated = useHydrated();
  const seat = usePlayerSeat();
  const { view, error, setError, apply } = usePoll(seat?.id ?? null, hydrated);

  useEffect(() => {
    if (view?.ended) clearPlayerSeat();
  }, [view?.ended]);

  if (!hydrated) return <p>Loading…</p>;
  if (view?.removed) {
    return (
      <section className="wg-card">
        <h1>You have been removed from this game</h1>
        <button className="wg-btn" type="button" onClick={() => clearPlayerSeat()}>
          Back to Join
        </button>
      </section>
    );
  }
  if (view?.ended) {
    return (
      <section className="wg-card">
        <h1>The host ended this game</h1>
        <p>Thanks for playing.</p>
        <button className="wg-btn" type="button" onClick={() => clearPlayerSeat()}>
          Back to Join
        </button>
      </section>
    );
  }
  if (!view?.you) {
    return <Join error={error} onError={setError} onView={apply} />;
  }
  return (
    <>
      <p className="wg-sr" aria-live="polite">
        {liveLine(view)}
      </p>
      {error ? <p className="wg-error" role="alert">{error}</p> : null}
      <TeamBar view={view} />
      {view.screen === "welcome" ? <Lobby view={view} /> : null}
      {view.screen === "jeopardy" ? <Jeopardy view={view} onError={setError} onView={apply} /> : null}
      {view.screen === "survey" ? <Survey view={view} onError={setError} onView={apply} /> : null}
      {view.screen === "snowman" ? <Snowman view={view} onError={setError} onView={apply} /> : null}
      {view.screen === "race" ? <Race view={view} onError={setError} onView={apply} /> : null}
      {view.screen === "results" && view.results ? <Results view={view} /> : null}
      <LeaveGame onLeave={() => leaveGame(view.you?.id ?? "", apply)} />
    </>
  );
}

function usePoll(playerId: string | null, enabled: boolean) {
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const apply = useCallback((next: PlayerView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      try {
        const query = playerId ? `?playerId=${encodeURIComponent(playerId)}` : "";
        const next = await getJson<PlayerView>(`/api/winter-games/state${query}`);
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Having trouble reaching the game.");
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), POLL_MS);
      }
    };
    void pull();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, playerId, apply]);
  return { view, error, setError, apply };
}

async function play(seatId: string, body: Record<string, unknown>): Promise<PlayerView> {
  return postJson<PlayerView>("/api/winter-games/play", { playerId: seatId, ...body });
}

function seatId(): string {
  const existing = JSON.parse(localStorage.getItem("winter-games-player:v1") || "null") as { id?: string } | null;
  return existing?.id || crypto.randomUUID();
}

function Join({ error, onError, onView }: { error: string | null; onError: (value: string | null) => void; onView: (view: PlayerView) => void }) {
  const [code, setCode] = useState("");
  const [nickname, setNickname] = useState("");
  return (
    <form
      className="wg-card"
      onSubmit={(event) => {
        event.preventDefault();
        const id = seatId();
        void postJson<PlayerView>("/api/winter-games/join", { playerId: id, nickname, code })
          .then((view) => {
            writePlayerSeat(id, code.trim().toUpperCase());
            onView(view);
          })
          .catch((err: unknown) => onError(err instanceof Error ? err.message : "Could not join."));
      }}
    >
      <p className="wg-kicker">Winter team games</p>
      <h1>Join the game</h1>
      <label className="wg-field">
        Game code
        <input value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" required aria-label="Game code" />
      </label>
      <label className="wg-field">
        Nickname
        <input value={nickname} maxLength={MAX_NAME_LENGTH} onChange={(event) => setNickname(event.target.value)} required aria-label="Nickname" />
      </label>
      {error ? <p className="wg-error" role="alert">{error}</p> : null}
      <button className="wg-btn ice" type="submit">Join</button>
    </form>
  );
}

const TEAM_TEXT = { snowflake: "#16131a", mitten: "#ffffff", pinecone: "#16131a" } as const;

function leaveGame(playerId: string, onView: (view: PlayerView) => void) {
  const finish = () => clearPlayerSeat();
  if (!playerId) {
    finish();
    return;
  }
  void play(playerId, { action: "leave" }).then(onView).finally(finish);
}

function TeamBar({ view }: { view: PlayerView }) {
  const team = view.you?.team ? TEAM_META[view.you.team] : null;
  return (
    <div className="wg-row">
      <strong>{view.you?.nickname}</strong>
      {team && view.you?.team ? (
        <span className="wg-pill" style={{ background: team.color, color: TEAM_TEXT[view.you.team] }}>
          <span aria-hidden="true">{team.icon}</span> {team.name}
        </span>
      ) : (
        <span className="wg-pill">No team</span>
      )}
    </div>
  );
}

function LeaveGame({ onLeave }: { onLeave: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <section className="wg-card" role="dialog" aria-labelledby="leave-title">
        <h2 id="leave-title">Are you sure?</h2>
        <div className="wg-row">
          <button className="wg-btn ice" type="button" onClick={() => setConfirming(false)}>Stay</button>
          <button className="wg-btn wg-warn" type="button" onClick={onLeave}>Leave</button>
        </div>
      </section>
    );
  }
  return (
    <div className="wg-leavebar">
      <button className="wg-btn wg-leave" type="button" onClick={() => setConfirming(true)}>
        Leave game
      </button>
    </div>
  );
}

function Lobby({ view }: { view: PlayerView }) {
  const team = view.you?.team ? TEAM_META[view.you.team].name : null;
  return (
    <section className="wg-card">
      <h1>You are in, {view.you?.nickname}.</h1>
      <p>Waiting for the host.</p>
      {team ? <p>You are on {team}.</p> : <p>The host will put you on a team.</p>}
    </section>
  );
}

function seconds(ms: number | null): string {
  if (ms == null) return "";
  return String(Math.max(0, Math.ceil(ms / 1000)));
}

function Jeopardy({ view, onError, onView }: { view: PlayerView; onError: (value: string | null) => void; onView: (view: PlayerView) => void }) {
  const game = view.jeopardy;
  const [text, setText] = useState("");
  const id = view.you?.id ?? "";
  return (
    <section className="wg-card">
      <h1>Jeopardy</h1>
      <p>Turn: {game.turnName} picks a clue.</p>
      {game.clue ? (
        <>
          <p className="wg-timer" aria-label={`${seconds(game.remainingMs)} seconds left`}>{seconds(game.remainingMs)}</p>
          <p className="wg-sr" aria-live="polite">{game.judging ? "Time is up." : `Clue opened. ${game.clue.clue}`}</p>
          <h2>{game.clue.category} for {game.clue.value}</h2>
          <p style={{ fontSize: "clamp(22px, 3vw, 32px)" }}>{game.clue.clue}</p>
          {game.locked ? <p>Answer locked in.</p> : game.judging ? <p>Waiting for the host.</p> : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void play(id, { action: "jeopardy", text }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again."));
              }}
            >
              <label className="wg-field">
                Your team answer
                <input value={text} onChange={(event) => setText(event.target.value)} aria-label="Your team answer" />
              </label>
              <button className="wg-btn" type="submit">Send answer</button>
            </form>
          )}
        </>
      ) : (
        <p>{game.status === "done" ? "The board is finished." : "Waiting for the host to open a clue."}</p>
      )}
    </section>
  );
}

function Survey({ view, onError, onView }: { view: PlayerView; onError: (value: string | null) => void; onView: (view: PlayerView) => void }) {
  const game = view.survey;
  const id = view.you?.id ?? "";
  const [answers, setAnswers] = useState<string[]>(game.yours ?? ["", "", "", "", "", ""]);
  const [guess, setGuess] = useState("");
  return (
    <section className="wg-card">
      <h1>Survey Says</h1>
      {game.phase === "open" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void play(id, { action: "survey", answers }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again."));
          }}
        >
          {game.prompts.map((prompt, index) => (
            <label className="wg-field" key={prompt}>
              {prompt}
              <input aria-label={prompt} value={answers[index] ?? ""} onChange={(event) => setAnswers((current) => current.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))} />
            </label>
          ))}
          <button className="wg-btn" type="submit">{game.yours ? "Update answers" : "Send answers"}</button>
        </form>
      ) : null}
      {game.phase === "round" ? (
        <>
          <p className="wg-timer" aria-label={`${seconds(game.remainingMs)} seconds left`}>{seconds(game.remainingMs)}</p>
          <h2>{game.prompts[game.prompt]}</h2>
          <ul>{game.guesses.map((item) => <li key={item}>{item}</li>)}</ul>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void play(id, { action: "guess", text: guess }).then((next) => { setGuess(""); onView(next); }).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again."));
            }}
          >
            <label className="wg-field">
              Add a guess
              <input value={guess} onChange={(event) => setGuess(event.target.value)} aria-label="Add a guess" />
            </label>
            <button className="wg-btn" type="submit" disabled={game.guesses.length >= 3}>Add guess</button>
          </form>
          <ul>
            {game.slots.map((slot) => (
              <li key={slot.index}>{slot.hidden ? `Answer ${slot.rank}: hidden` : `${slot.rank}. ${slot.text} (${slot.count})`}</li>
            ))}
          </ul>
        </>
      ) : null}
      {game.phase === "idle" || game.phase === "review" ? <p>Waiting for the host.</p> : null}
      {game.phase === "done" ? <p>Survey Says is finished.</p> : null}
    </section>
  );
}

function Snowman({ view, onError, onView }: { view: PlayerView; onError: (value: string | null) => void; onView: (view: PlayerView) => void }) {
  const game = view.snowman;
  const id = view.you?.id ?? "";
  return (
    <section className="wg-card">
      <h1>Snowman</h1>
      <p>Round {game.round} of {game.rounds}</p>
      {game.phase === "setup" ? (
        <button
          className="wg-btn ice wg-optout"
          type="button"
          aria-pressed={game.optOut}
          onClick={() => {
            void play(id, { action: "optOut", optOut: !game.optOut }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again."));
          }}
        >
          {game.optOut ? "I will draw" : "I would rather not draw"}
        </button>
      ) : null}
      {game.phase === "draw" ? (
        <>
          <p className="wg-timer" aria-label={`${seconds(game.remainingMs)} seconds left`}>{seconds(game.remainingMs)}</p>
          <h2>{game.prompt}</h2>
          {game.optOut ? <p>You are sitting this drawing out. You can still vote.</p> : game.submitted ? <p>Drawing sent.</p> : (
            <DrawPad disabled={false} onDone={(image) => { void play(id, { action: "drawing", image }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again.")); }} />
          )}
        </>
      ) : null}
      {game.phase === "gallery" || game.phase === "vote" || game.phase === "reveal" || game.phase === "done" ? (
        <>
          {game.phase === "vote" ? <p className="wg-timer" aria-label={`${seconds(game.remainingMs)} seconds left`}>{seconds(game.remainingMs)}</p> : null}
          <div className="wg-gallery">
            {game.gallery.map((item) => (
              <figure key={item.number}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.nickname ? `Drawing by ${item.nickname}` : `Drawing ${item.number}`} />
                <figcaption>
                  {item.number}. {item.nickname ?? "Anonymous"}
                  {item.votes != null ? ` · ${item.votes} votes` : ""}
                  {game.roundWinners.includes(item.playerId ?? "") ? " · Snowman of the Round" : ""}
                </figcaption>
                {game.phase === "vote" && !game.votingClosed ? (
                  <button className="wg-btn" type="button" disabled={item.playerId === id} onClick={() => { void play(id, { action: "vote", artistId: item.playerId }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again.")); }}>
                    {game.votedFor === item.playerId ? "Your vote" : "Vote"}
                  </button>
                ) : null}
              </figure>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

function Race({ view, onError, onView }: { view: PlayerView; onError: (value: string | null) => void; onView: (view: PlayerView) => void }) {
  const game = view.race;
  const id = view.you?.id ?? "";
  const [text, setText] = useState("");
  return (
    <section className="wg-card">
      <h1>Race to the North Pole</h1>
      <p>{game.message}</p>
      <RaceBoard layout={view.race.layout} positions={view.race.positions} highlight={view.you?.team} />
      {game.yourTurn && game.phase === "turn" && !game.rolled ? (
        <button className="wg-btn" type="button" onClick={() => { void play(id, { action: "roll" }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again.")); }}>
          Roll
        </button>
      ) : game.phase === "turn" ? <p>Waiting for {game.turnName}.</p> : null}
      {game.phase === "tie" && game.tieTeams.includes(view.you?.team as TeamId) && view.you?.team && game.tieRolls[view.you.team] == null ? (
        <button className="wg-btn" type="button" onClick={() => { void play(id, { action: "roll" }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again.")); }}>
          Roll
        </button>
      ) : null}
      {game.challenge && game.yourTurn ? (
        <>
          <p className="wg-timer" aria-label={`${seconds(game.challenge.remainingMs)} seconds left`}>{seconds(game.challenge.remainingMs)}</p>
          <h2>{game.challenge.prompt}</h2>
          {game.challenge.locked ? <p>Answer locked in.</p> : (
            <form onSubmit={(event) => { event.preventDefault(); void play(id, { action: "race", text }).then(onView).catch((err: unknown) => onError(err instanceof Error ? err.message : "Try again.")); }}>
              <label className="wg-field">Answer<input value={text} onChange={(event) => setText(event.target.value)} aria-label="Challenge answer" /></label>
              <button className="wg-btn" type="submit">Send</button>
            </form>
          )}
        </>
      ) : null}
      {game.phase === "done" && game.winner ? <p>{TEAM_META[game.winner].name} reached the North Pole.</p> : null}
    </section>
  );
}

function Results({ view }: { view: PlayerView }) {
  const results = view.results;
  if (!results) return null;
  return (
    <section className="wg-card">
      <h1>Final Results</h1>
      <Trophy label="Jeopardy" names={results.jeopardy.winners.map((team) => TEAM_META[team].name)} />
      <Trophy label="Survey Says" names={results.survey.winners.map((team) => TEAM_META[team].name)} />
      <Trophy label="Race" names={results.race.winner ? [TEAM_META[results.race.winner].name] : []} />
      <h2>Snowman</h2>
      {results.snowman.map((artist) => (
        <figure key={artist.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artist.image} alt="" style={{ maxWidth: 280 }} />
          <figcaption>{artist.nickname} · {artist.votes} votes</figcaption>
        </figure>
      ))}
    </section>
  );
}

function Trophy({ label, names }: { label: string; names: string[] }) {
  return (
    <p>
      <span aria-hidden="true">🏆 </span>
      <strong>{label}:</strong> {names.length ? names.join(" and ") : "Not played"}
    </p>
  );
}

function liveLine(view: PlayerView): string {
  if (view.screen === "jeopardy" && view.jeopardy.clue) return view.jeopardy.judging ? "Time is up." : view.jeopardy.clue.clue;
  if (view.screen === "race" && view.race.yourTurn && view.race.phase === "turn") return "Your turn to roll.";
  return "";
}
