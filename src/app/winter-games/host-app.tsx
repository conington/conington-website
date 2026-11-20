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
          <h1>Winter team games</h1>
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
          {view.screen === "welcome" ? <Roster view={view} apply={apply} setError={setError} /> : <TeamSummary view={view} />}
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

function TeamMaker({ view, apply, setError }: ActionProps) {
  const [count, setCount] = useState(view.teamCount);
  const [confirming, setConfirming] = useState(false);
  const make = () => {
    setConfirming(false);
    void send({ type: "makeTeams", count }, apply, setError);
  };
  const options = Array.from({ length: view.maxTeams - view.minTeams + 1 }, (_, index) => view.minTeams + index);
  return (
    <div className="wg-teammaker">
      <label>
        Number of teams{" "}
        <select className="wg-inline" aria-label="Number of teams" value={count} onChange={(event) => setCount(Number(event.target.value))}>
          {options.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      {!view.teamsMade ? (
        <button type="button" className="wg-btn" onClick={make} disabled={view.players.length === 0}>Make teams</button>
      ) : confirming ? (
        <div className="wg-confirm" role="dialog" aria-labelledby="reshuffle-title">
          <p id="reshuffle-title"><strong>Reshuffle teams?</strong> Everyone gets a new random team.</p>
          <div className="wg-row">
            <button type="button" className="wg-btn ice" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="wg-btn wg-warn" onClick={make}>Yes, reshuffle</button>
          </div>
        </div>
      ) : (
        <button type="button" className="wg-btn ice" onClick={() => setConfirming(true)}>Reshuffle teams</button>
      )}
    </div>
  );
}

function TeamName({ team, apply, setError }: { team: HostView["teams"][number]; apply: (view: HostView) => void; setError: (value: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(team.name);
  if (!editing) {
    return (
      <div className="wg-teamhead" style={{ background: team.color, color: team.ink }}>
        <h2>{team.name}</h2>
        <button type="button" className="wg-rename" style={{ color: team.ink, borderColor: team.ink }} onClick={() => { setName(team.name); setEditing(true); }}>
          Rename
        </button>
      </div>
    );
  }
  return (
    <form
      className="wg-teamhead"
      style={{ background: team.color, color: team.ink }}
      onSubmit={(event) => {
        event.preventDefault();
        setEditing(false);
        void send({ type: "renameTeam", team: team.id, name }, apply, setError);
      }}
    >
      <input aria-label={`New name for ${team.name}`} value={name} maxLength={24} onChange={(event) => setName(event.target.value)} autoFocus />
      <button type="submit" className="wg-rename" style={{ color: team.ink, borderColor: team.ink }}>Save</button>
    </form>
  );
}

function Member({ member, teamId, view, apply, setError }: { member: { id: string; nickname: string }; teamId: string | null } & ActionProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="wg-member">
      <span className="wg-name">{member.nickname}</span>
      {view.teamsMade ? (
        <select aria-label={`Move ${member.nickname} to`} value={teamId ?? ""} onChange={(event) => send({ type: "movePlayer", playerId: member.id, team: event.target.value }, apply, setError)}>
          {teamId ? null : <option value="">Pick a team</option>}
          {view.teams.map((team) => <option key={team.id} value={team.id}>{team.id === teamId ? team.name : `Move to ${team.name}`}</option>)}
        </select>
      ) : null}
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
  const waiting = view.players.filter((player) => !player.team);
  return (
    <section className="wg-card">
      <h2>Who has joined</h2>
      {view.players.length === 0 ? <p>No one has joined yet.</p> : null}
      <TeamMaker key={view.teamsMade ? "made" : "new"} view={view} apply={apply} setError={setError} />
      {waiting.length > 0 ? (
        <div className="wg-team wg-waiting">
          <h2>{view.teamsMade ? "No team yet" : "Joined, waiting for teams"}</h2>
          {waiting.map((member) => <Member key={member.id} member={member} teamId={null} view={view} apply={apply} setError={setError} />)}
        </div>
      ) : null}
      {view.startTeam ? (
        <label>
          Starting team{" "}
          <select className="wg-inline" aria-label="Starting team" value={view.startTeam} onChange={(event) => send({ type: "startTeam", team: event.target.value }, apply, setError)}>
            {view.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
      ) : null}
      {view.teams.length > 0 ? (
        <div className="wg-teams" data-count={view.teams.length}>
          {view.teams.map((team) => (
            <div key={team.id} className="wg-team" style={{ borderColor: team.color, background: `color-mix(in srgb, ${team.color} 18%, #0c0e12)` }}>
              <TeamName key={team.name} team={team} apply={apply} setError={setError} />
              {team.members.length === 0 ? <p className="wg-empty">No players yet</p> : null}
              {team.members.map((member) => <Member key={member.id} member={member} teamId={team.id} view={view} apply={apply} setError={setError} />)}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

type ActionProps = { view: HostView; apply: (view: HostView) => void; setError: (value: string | null) => void };

function TeamSummary({ view }: { view: HostView }) {
  return (
    <p className="wg-summary">
      {view.teams.map((team) => `${team.icon} ${team.name}: ${team.members.map((member) => member.nickname).join(", ") || "empty"}`).join(" · ")}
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
      <Scoreboard teams={view.teams} scores={game.scores} />
      {game.clue ? (
        <>
          <p className="wg-timer">{game.remainingMs == null ? "" : Math.ceil(game.remainingMs / 1000)}</p>
          <h2>{game.clue.clue}</h2>
          {game.judging && game.clue.answer ? <p>Answer: {game.clue.answer}</p> : null}
          {game.judging && game.answers ? game.answers.map((answer) => (
            <p key={answer.team}>
              {answer.name}: {answer.text || "(no answer)"} {answer.looksRight ? "· looks right" : ""}
              <button type="button" className="wg-btn" onClick={() => send({ type: "jeopardyMark", team: answer.team, verdict: "right" }, apply, setError)}>Right</button>
              <button type="button" className="wg-btn ice" onClick={() => send({ type: "jeopardyMark", team: answer.team, verdict: "wrong" }, apply, setError)}>Wrong</button>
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
          <ScoreButtons teams={view.teams} apply={apply} setError={setError} type="jeopardyScore" />
          <button type="button" className="wg-btn wg-warn" onClick={() => send({ type: "jeopardyEnd" }, apply, setError)}>End Jeopardy</button>
        </div>
      )}
    </section>
  );
}

function Scoreboard({ teams, scores }: { teams: HostView["teams"]; scores: Record<string, number> }) {
  return (
    <div className="wg-scoreboard">
      {teams.map((team) => (
        <p key={team.id} className="wg-score" style={{ borderColor: team.color }}>
          <span style={{ color: team.color }}>{team.name}</span>
          <strong>{scores[team.id] ?? 0}</strong>
        </p>
      ))}
    </div>
  );
}

function ScoreButtons({ teams, apply, setError, type }: { teams: HostView["teams"]; apply: (view: HostView) => void; setError: (value: string | null) => void; type: string }) {
  return (
    <div className="wg-adjust">
      {teams.map((team) => (
        <div key={team.id}>
          <button type="button" className="wg-btn ice" onClick={() => send({ type, team: team.id, delta: 100 }, apply, setError)}>+ {team.name}</button>
          <button type="button" className="wg-btn ice" onClick={() => send({ type, team: team.id, delta: -100 }, apply, setError)}>− {team.name}</button>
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
      <Scoreboard teams={view.teams} scores={game.scores} />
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
          {game.allGuesses.map((team) => (
            <p key={team.team}>
              {team.name}: {team.guesses.join(", ") || "(none)"}
              {game.slots.map((slot) => slot.hidden ? null : (
                <button key={slot.index} type="button" className="wg-btn ice" onClick={() => send({ type: "surveyConfirm", team: team.team, slot: slot.index }, apply, setError)}>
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
      <ScoreButtons teams={view.teams} apply={apply} setError={setError} type="surveyScore" />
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
      <RaceBoard layout={game.layout} positions={game.positions} teams={view.teams} />
      {game.challenge ? (
        <>
          <p className="wg-timer">{Math.ceil(game.challenge.remainingMs / 1000)}</p>
          <h2>{game.challenge.prompt}</h2>
          {game.challenge.answer ? <p>Answer: {game.challenge.answer} {game.challenge.looksRight ? "· looks right" : ""}</p> : null}
          {game.challenge.examples.length ? <p>Examples: {game.challenge.examples.join(", ")}</p> : null}
          {game.challenge.response ? <p>Team wrote: {game.challenge.response}</p> : null}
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
      {view.teams.map((team) => (
        <label key={team.id} className="wg-field">
          Move {team.name} to square
          <input aria-label={`Move ${team.name}`} type="number" min={0} max={30} defaultValue={game.positions[team.id] ?? 0} onBlur={(event) => send({ type: "raceMove", team: team.id, square: Number(event.target.value) }, apply, setError)} />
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
