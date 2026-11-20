"use client";

import { useCallback, useEffect, useState } from "react";

import { POLL_MS, PUBLIC_JOIN_ADDRESS } from "@/lib/winter-games/constants";
import type { HostView } from "@/lib/winter-games/views";
import { getJson, postJson, useHydrated } from "./client";
import { LightStrand } from "./decorations";
import { RaceBoard } from "./race-board";

const MENUS = [
  ["welcome", "Welcome"],
  ["jeopardy", "Jeopardy"],
  ["survey", "Survey Says"],
  ["snowman", "Snowman"],
  ["race", "Race to the North Pole"],
  ["results", "Final Results"],
] as const;

export function HostApp({ testUrl }: { testUrl: string | null }) {
  const hydrated = useHydrated();
  const { view, error, setError, apply } = useHostPoll(hydrated);
  const [confirmEnd, setConfirmEnd] = useState(false);
  if (!hydrated) return <p>Loading…</p>;
  if (!view) return error ? <p className="wg-error">{error}</p> : <p>Opening the host desk…</p>;
  return (
    <>
      <p className="wg-sr" aria-live="polite">{view.jeopardy.judging ? "Time is up." : ""}</p>
      {error ? <p className="wg-error" role="alert">{error}</p> : null}
      <JoinAddress testUrl={testUrl} />
      {!view.live || view.ended ? (
        <section className="wg-card">
          <LightStrand />
          <h1>Winter Games</h1>
          <p>When people have joined, start the game.</p>
          <button className="wg-btn" type="button" onClick={() => send({ type: "start" }, apply, setError)}>Start the game</button>
          <Roster view={view} apply={apply} setError={setError} />
        </section>
      ) : (
        <>
          <LightStrand />
          <div className="wg-menu">
            {MENUS.map(([screen, label]) => (
              <button key={screen} type="button" className="wg-btn" aria-current={view.screen === screen} onClick={() => send({ type: "screen", screen }, apply, setError)}>
                {label}
              </button>
            ))}
          </div>
          {view.screen === "welcome" ? <Roster view={view} apply={apply} setError={setError} /> : <PlayerSummary view={view} />}
          {view.screen === "welcome" ? <Welcome view={view} apply={apply} setError={setError} /> : null}
          {view.screen === "jeopardy" ? <Jeopardy view={view} apply={apply} setError={setError} /> : null}
          {view.screen === "survey" ? <Survey view={view} apply={apply} setError={setError} /> : null}
          {view.screen === "snowman" ? <Snowman view={view} apply={apply} setError={setError} /> : null}
          {view.screen === "race" ? <Race view={view} apply={apply} setError={setError} /> : null}
          {view.screen === "results" ? <Results view={view} /> : null}
          {confirmEnd ? (
            <div className="wg-card" role="dialog" aria-labelledby="end-title">
              <h2 id="end-title">End the event for everyone?</h2>
              <p>Nicknames, answers, drawings, and scores will be deleted.</p>
              <div className="wg-row">
                <button className="wg-btn ice" type="button" onClick={() => setConfirmEnd(false)}>
                  Keep playing
                </button>
                <button className="wg-btn wg-warn" type="button" onClick={() => { setConfirmEnd(false); void send({ type: "end" }, apply, setError); }}>
                  Yes, end the event
                </button>
              </div>
            </div>
          ) : (
            <button className="wg-btn wg-warn" type="button" onClick={() => setConfirmEnd(true)}>
              End event
            </button>
          )}
        </>
      )}
    </>
  );
}

function useHostPoll(enabled: boolean) {
  const [view, setView] = useState<HostView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const apply = useCallback((next: HostView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/winter-games/host");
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
  }, [enabled, apply]);
  return { view, error, setError, apply };
}

function send(body: Record<string, unknown>, apply: (view: HostView) => void, setError: (value: string | null) => void) {
  return postJson<HostView>("/api/winter-games/host", body).then(apply).catch((err: unknown) => {
    setError(err instanceof Error ? err.message : "Try again.");
  });
}

function JoinAddress({ testUrl }: { testUrl: string | null }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(`https://${PUBLIC_JOIN_ADDRESS}`)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => setCopied(false));
  };
  return (
    <div className="wg-join">
      <p className="wg-join-label">Players join at</p>
      <p className="wg-join-url">
        <span className="wg-nowrap">{PUBLIC_JOIN_ADDRESS.split("/")[0]}/</span>
        <wbr />
        <span className="wg-nowrap">{PUBLIC_JOIN_ADDRESS.split("/").slice(1).join("/")}</span>
      </p>
      <button type="button" className="wg-btn ice" onClick={copy}>{copied ? "Copied!" : "Copy link"}</button>
      {testUrl ? <p className="wg-join-test">Test site: {testUrl}</p> : null}
    </div>
  );
}

function Member({ member, apply, setError }: { member: HostView["players"][number]; apply: ActionProps["apply"]; setError: ActionProps["setError"] }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="wg-member">
      <span className="wg-name">{member.nickname}</span>
      {confirming ? (
        <div className="wg-confirm" role="dialog" aria-label={`Remove ${member.nickname}?`}>
          <p><strong>Remove {member.nickname}?</strong></p>
          <div className="wg-row">
            <button type="button" className="wg-btn ice" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="wg-btn wg-warn" onClick={() => { setConfirming(false); void send({ type: "remove", playerId: member.id }, apply, setError); }}>Yes, remove</button>
          </div>
        </div>
      ) : (
        <button type="button" className="wg-btn wg-warn" onClick={() => setConfirming(true)}>Remove</button>
      )}
    </div>
  );
}

function Roster({ view, apply, setError }: ActionProps) {
  return (
    <section className="wg-card">
      <h2>Who has joined</h2>
      {view.players.length === 0 ? <p>No one has joined yet.</p> : null}
      <div className="wg-roster">
        {view.players.map((member) => (
          <Member key={member.id} member={member} apply={apply} setError={setError} />
        ))}
      </div>
    </section>
  );
}

type ActionProps = { view: HostView; apply: (view: HostView) => void; setError: (value: string | null) => void };

function PlayerSummary({ view }: { view: HostView }) {
  return (
    <p className="wg-summary">
      {view.players.map((player) => player.nickname).join(" · ") || "No one has joined yet."}
    </p>
  );
}

function Welcome({ view, apply, setError }: ActionProps) {
  const [names, setNames] = useState("");
  return (
    <section className="wg-card">
      <h1>Welcome</h1>
      <p className="wg-lead">Bingo tie-breaker</p>
      <label className="wg-field">
        Tied names
        <textarea aria-label="Tied names" value={names} onChange={(event) => setNames(event.target.value)} />
      </label>
      <button className="wg-btn ice" type="button" onClick={() => send({ type: "bingoPick", names: names.split(/[\n,]/) }, apply, setError)}>Random pick</button>
      {view.tiePick ? <p className="wg-code">{view.tiePick}</p> : null}
    </section>
  );
}

function Jeopardy({ view, apply, setError }: ActionProps) {
  const game = view.jeopardy;
  return (
    <section className="wg-card">
      <h1>Jeopardy</h1>
      <p className="wg-turn">{game.turnName} picks.</p>
      <Scoreboard players={view.players} scores={game.scores} />
      {game.clue ? (
        <>
          <p className="wg-timer">{game.remainingMs == null ? "" : Math.ceil(game.remainingMs / 1000)}</p>
          <h2>{game.clue.clue}</h2>
          {game.judging && game.clue.answer ? <p>Answer: {game.clue.answer}</p> : null}
          {game.judging && game.answers ? game.answers.map((answer) => (
            <p key={answer.playerId}>
              {answer.name}: {answer.text || "(no answer)"} {answer.looksRight ? "· looks right" : ""}
              <button type="button" className="wg-btn" onClick={() => send({ type: "jeopardyMark", playerId: answer.playerId, verdict: "right" }, apply, setError)}>Right</button>
              <button type="button" className="wg-btn ice" onClick={() => send({ type: "jeopardyMark", playerId: answer.playerId, verdict: "wrong" }, apply, setError)}>Wrong</button>
            </p>
          )) : null}
          <div className="wg-row">
            <button type="button" className="wg-btn ice" onClick={() => send({ type: "jeopardyPause" }, apply, setError)}>{game.paused ? "Resume" : "Pause"}</button>
            <button type="button" className="wg-btn ice" onClick={() => send({ type: "jeopardyAdd" }, apply, setError)}>+10 seconds</button>
          </div>
        </>
      ) : (
        <div>
          <div className="wg-board">
            {game.categories.map((category) => (
              <div key={category} className="wg-col">
                <p className="wg-cat">{category}</p>
                {game.clues.filter((clue) => clue.category === category).map((clue) => (
                  <button key={clue.id} type="button" className={`wg-btn wg-clue ${clue.used ? "used" : ""}`} disabled={clue.used} onClick={() => send({ type: "jeopardyOpen", clueId: clue.id }, apply, setError)}>
                    {clue.value}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <ScoreButtons players={view.players} apply={apply} setError={setError} type="jeopardyScore" />
          <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "jeopardyEnd" }, apply, setError)}>End Jeopardy</button>
        </div>
      )}
    </section>
  );
}

function Scoreboard({ players, scores }: { players: HostView["players"]; scores: Record<string, number> }) {
  return (
    <div className="wg-scoreboard">
      {players.map((player) => (
        <p key={player.id} className="wg-score" style={{ borderColor: player.color }}>
          <span style={{ color: player.color }}>{player.nickname}</span>
          <strong>{scores[player.id] ?? 0}</strong>
        </p>
      ))}
    </div>
  );
}

function ScoreButtons({ players, apply, setError, type }: { players: HostView["players"]; apply: (view: HostView) => void; setError: (value: string | null) => void; type: string }) {
  return (
    <div className="wg-adjust">
      {players.map((player) => (
        <div key={player.id}>
          <button type="button" className="wg-btn ice" onClick={() => send({ type, playerId: player.id, delta: 100 }, apply, setError)}>+ {player.nickname}</button>
          <button type="button" className="wg-btn ice" onClick={() => send({ type, playerId: player.id, delta: -100 }, apply, setError)}>− {player.nickname}</button>
        </div>
      ))}
    </div>
  );
}

function Survey({ view, apply, setError }: ActionProps) {
  const game = view.survey;
  return (
    <section className="wg-card">
      <h1>Survey Says</h1>
      <Scoreboard players={view.players} scores={game.scores} />
      <p>{game.finished} of {game.total} finished.</p>
      <div className="wg-row">
        <button type="button" className="wg-btn" onClick={() => send({ type: "surveyStart" }, apply, setError)}>Start survey</button>
        <button type="button" className="wg-btn ice" onClick={() => send({ type: "surveyClose" }, apply, setError)}>Close survey</button>
        <button type="button" className="wg-btn ice" onClick={() => send({ type: "surveyNext" }, apply, setError)}>Next prompt</button>
        <button type="button" className="wg-btn ice" onClick={() => send({ type: "surveyFlip" }, apply, setError)}>Flip next answer</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "surveyEnd" }, apply, setError)}>End</button>
      </div>
      {game.phase === "round" ? (
        <>
          <p className="wg-timer">{game.remainingMs == null ? "" : Math.ceil(game.remainingMs / 1000)}</p>
          <h2>{game.prompts[game.prompt]}</h2>
          <ul>
            {game.slots.map((slot) => <li key={slot.index}>{slot.hidden ? `${slot.rank}. hidden` : `${slot.rank}. ${slot.text} (${slot.count})`}</li>)}
          </ul>
          {game.allGuesses.map((person) => (
            <p key={person.playerId}>
              {person.name}: {person.guesses.join(", ") || "(none)"}
              {game.slots.map((slot) => slot.hidden ? null : (
                <button key={slot.index} type="button" className="wg-btn ice" onClick={() => send({ type: "surveyConfirm", playerId: person.playerId, slot: slot.index }, apply, setError)}>
                  Mark {slot.rank}
                </button>
              ))}
            </p>
          ))}
        </>
      ) : null}
      {game.phase === "review" ? game.groups.map((group) => (
        <div key={group.prompt}>
          <h2>{group.prompt}</h2>
          <ul>
            {group.answers.map((answer, index) => (
              <li key={answer.label}>
                {answer.label} ({answer.count})
                {index > 0 ? (
                  <button type="button" className="wg-btn ice" onClick={() => send({ type: "surveyMerge", prompt: group.index, from: answer.label, into: group.answers[index - 1]?.label }, apply, setError)}>
                    Merge with the one above
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )) : null}
      <ScoreButtons players={view.players} apply={apply} setError={setError} type="surveyScore" />
    </section>
  );
}

function snowStep(phase: string, step: "start" | "vote" | "reveal" | "next"): string {
  const next = phase === "setup" ? "start" : phase === "draw" || phase === "gallery" ? "vote" : phase === "vote" ? "reveal" : phase === "reveal" ? "next" : "";
  return step === next ? "wg-btn" : "wg-btn ice";
}

function Snowman({ view, apply, setError }: ActionProps) {
  const game = view.snowman;
  const [prompt, setPrompt] = useState(game.prompt);
  return (
    <section className="wg-card">
      <h1>Snowman</h1>
      <label className="wg-field">
        Rounds
        <select aria-label="Rounds" value={game.rounds} onChange={(event) => send({ type: "snowRounds", rounds: Number(event.target.value) }, apply, setError)}>
          {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      <label className="wg-field">
        Prompt
        <input aria-label="Prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
      </label>
      <button type="button" className="wg-btn ice" onClick={() => send({ type: "snowPrompt", prompt }, apply, setError)}>Use this prompt</button>
      <div className="wg-row">
        {game.prompts.map((item) => (
          <button key={item} type="button" className="wg-btn ice" onClick={() => { setPrompt(item); void send({ type: "snowPrompt", prompt: item }, apply, setError); }}>{item}</button>
        ))}
      </div>
      <div className="wg-row wg-snowsteps">
        <button type="button" className={snowStep(game.phase, "start")} disabled={game.phase !== "setup"} onClick={() => send({ type: "snowStart" }, apply, setError)}>Start</button>
        <button type="button" className={snowStep(game.phase, "vote")} disabled={game.phase !== "draw" && game.phase !== "gallery"} onClick={() => send({ type: "snowVote" }, apply, setError)}>Voting</button>
        <button type="button" className={snowStep(game.phase, "reveal")} disabled={game.phase !== "vote"} onClick={() => send({ type: "snowReveal" }, apply, setError)}>Reveal</button>
        <button type="button" className={snowStep(game.phase, "next")} disabled={game.phase !== "reveal"} onClick={() => send({ type: "snowNext" }, apply, setError)}>Next</button>
      </div>
      <div className="wg-row">
        <button type="button" className="wg-btn ice" disabled={game.phase !== "draw"} onClick={() => send({ type: "snowAdd" }, apply, setError)}>+30 seconds</button>
        <button type="button" className="wg-btn ice" disabled={game.phase !== "vote"} onClick={() => send({ type: "snowCloseVote" }, apply, setError)}>Close voting</button>
        <button type="button" className="wg-btn ice" onClick={() => send({ type: "snowGallery" }, apply, setError)}>Show gallery</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "snowEnd" }, apply, setError)}>End</button>
      </div>
      <p>{game.voteCount} of {game.voters} voted.</p>
      {game.phase === "draw" ? <p className="wg-timer">{game.remainingMs == null ? "" : Math.ceil(game.remainingMs / 1000)}</p> : null}
      <h2>{game.prompt}</h2>
      <div className="wg-gallery">
        {game.gallery.map((item) => (
          <figure key={item.number}>
            {/* Drawings are data URLs from the live session, not site images. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={`Drawing ${item.number}`} />
            <figcaption>{item.number}. {item.nickname ?? "Anonymous"}{item.votes != null ? ` · ${item.votes}` : ""}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function Race({ view, apply, setError }: ActionProps) {
  const game = view.race;
  return (
    <section className="wg-card">
      <h1>Race to the North Pole</h1>
      {game.boardError ? <p className="wg-error">{game.boardError}</p> : null}
      <p>{game.message}</p>
      <p>Turn: {game.turnName}. {game.lastRoll ? `Last roll ${game.lastRoll}.` : ""}</p>
      <RaceBoard layout={game.layout} positions={game.positions} players={view.players} />
      {game.challenge ? (
        <>
          <p className="wg-timer">{Math.ceil(game.challenge.remainingMs / 1000)}</p>
          <h2>{game.challenge.prompt}</h2>
          {game.challenge.answer ? <p>Answer: {game.challenge.answer} {game.challenge.looksRight ? "· looks right" : ""}</p> : null}
          {game.challenge.examples.length ? <p>Examples: {game.challenge.examples.join(", ")}</p> : null}
          {game.challenge.response ? <p>{game.turnName} wrote: {game.challenge.response}</p> : null}
          <button type="button" className="wg-btn" onClick={() => send({ type: "raceJudge", verdict: "right" }, apply, setError)}>Right</button>
          <button type="button" className="wg-btn ice" onClick={() => send({ type: "raceJudge", verdict: "wrong" }, apply, setError)}>Wrong</button>
        </>
      ) : null}
      <div className="wg-row">
        <button type="button" className="wg-btn" onClick={() => send({ type: "raceStart" }, apply, setError)}>Start</button>
        <button type="button" className="wg-btn ice" onClick={() => send({ type: "raceSkip" }, apply, setError)}>Skip turn</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "raceAgain" }, apply, setError)}>Play again</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "raceEnd" }, apply, setError)}>End race</button>
      </div>
      {view.players.map((player) => (
        <label key={player.id} className="wg-field">
          Move {player.nickname} to square
          <input aria-label={`Move ${player.nickname}`} type="number" min={0} max={30} defaultValue={game.positions[player.id] ?? 0} onBlur={(event) => send({ type: "raceMove", playerId: player.id, square: Number(event.target.value) }, apply, setError)} />
        </label>
      ))}
    </section>
  );
}

function Results({ view }: { view: HostView }) {
  const results = view.results;
  return (
    <section className="wg-card">
      <h1>Final Results</h1>
      <p>Jeopardy: {results.jeopardy.winners.join(" and ") || "Not played"}</p>
      <p>Survey Says: {results.survey.winners.join(" and ") || "Not played"}</p>
      <p>Race: {results.race.winner || "Not played"}</p>
      <h2>Snowman</h2>
      {results.snowman.map((artist) => (
        <figure key={artist.id}>
          {artist.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={artist.image} alt="" style={{ maxWidth: 320 }} />
          ) : null}
          <figcaption>{artist.nickname} · {artist.votes} votes · Snowman of the Round</figcaption>
        </figure>
      ))}
    </section>
  );
}
