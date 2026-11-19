"use client";

import { useCallback, useEffect, useState } from "react";

import { POLL_MS, TEAM_META, TEAMS, type TeamId } from "@/lib/winter-games/constants";
import type { HostView } from "@/lib/winter-games/views";
import { HOST_CODE_HEADER, clearStoredHostCode, getJson, postJson, useHostCode, useHydrated, writeStoredHostCode } from "./client";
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

export function HostApp({ hostCodeConfigured, joinUrl }: { hostCodeConfigured: boolean; joinUrl: string }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated);
  const [confirmEnd, setConfirmEnd] = useState(false);
  if (!hydrated) return <p>Loading…</p>;
  if (!hostCodeConfigured) {
    return (
      <section className="wg-card">
        <h1>The host code is not set</h1>
        <p>Add WINTER_GAMES_HOST_CODE in the project settings, then refresh. If that is not set, the Fall Fest host code is used instead.</p>
      </section>
    );
  }
  if (!code) return <Unlock onError={setError} error={error} />;
  if (!view) return error ? <p className="wg-error">{error}</p> : <p>Opening the host desk…</p>;
  return (
    <>
      <p className="wg-sr" aria-live="polite">{view.jeopardy.judging ? "Time is up." : ""}</p>
      {error ? <p className="wg-error" role="alert">{error}</p> : null}
      {!view.live || view.ended ? (
        <section className="wg-card">
          <LightStrand />
          <h1>Winter team games</h1>
          <button className="wg-btn" type="button" onClick={() => send(code, { type: "start" }, apply, setError)}>Start the game</button>
        </section>
      ) : (
        <>
          <p className="wg-kicker">Game code</p>
          <p className="wg-gamecode">{view.code}</p>
          <p className="wg-join">{joinUrl}</p>
          <LightStrand />
          <div className="wg-menu">
            {MENUS.map(([screen, label]) => (
              <button key={screen} type="button" className="wg-btn" aria-current={view.screen === screen} onClick={() => send(code, { type: "screen", screen }, apply, setError)}>
                {label}
              </button>
            ))}
          </div>
          {view.screen === "welcome" ? <Lobby view={view} code={code} apply={apply} setError={setError} /> : <TeamSummary view={view} />}
          {view.screen === "welcome" ? <Welcome view={view} code={code} apply={apply} setError={setError} /> : null}
          {view.screen === "jeopardy" ? <Jeopardy view={view} code={code} apply={apply} setError={setError} /> : null}
          {view.screen === "survey" ? <Survey view={view} code={code} apply={apply} setError={setError} /> : null}
          {view.screen === "snowman" ? <Snowman view={view} code={code} apply={apply} setError={setError} /> : null}
          {view.screen === "race" ? <Race view={view} code={code} apply={apply} setError={setError} /> : null}
          {view.screen === "results" ? <Results view={view} /> : null}
          {confirmEnd ? (
            <div className="wg-card" role="dialog" aria-labelledby="end-title">
              <h2 id="end-title">End the event for everyone?</h2>
              <p>Nicknames, answers, drawings, and scores will be deleted.</p>
              <div className="wg-row">
                <button className="wg-btn ice" type="button" onClick={() => setConfirmEnd(false)}>
                  Keep playing
                </button>
                <button className="wg-btn wg-warn" type="button" onClick={() => { setConfirmEnd(false); void send(code, { type: "end" }, apply, setError); }}>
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

function Unlock({ error, onError }: { error: string | null; onError: (value: string | null) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="wg-card"
      onSubmit={(event) => {
        event.preventDefault();
        void getJson("/api/winter-games/host", { [HOST_CODE_HEADER]: value.trim() })
          .then(() => writeStoredHostCode(value.trim()))
          .catch((err: unknown) => onError(err instanceof Error ? err.message : "That code doesn't match."));
      }}
    >
      <LightStrand />
      <h1>Enter the host code</h1>
      <label className="wg-field">
        Host code
        <input type="password" value={value} onChange={(event) => setValue(event.target.value)} autoComplete="current-password" aria-label="Host code" />
      </label>
      {error ? <p className="wg-error">{error}</p> : null}
      <button className="wg-btn" type="submit">Unlock</button>
    </form>
  );
}

function useHostPoll(code: string | null, enabled: boolean) {
  const [view, setView] = useState<HostView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const apply = useCallback((next: HostView) => {
    setView((current) => (current && next.revision < current.revision ? current : next));
    setError(null);
  }, []);
  useEffect(() => {
    if (!enabled || !code) return;
    let cancelled = false;
    let timer = 0;
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/winter-games/host", { [HOST_CODE_HEADER]: code });
        if (!cancelled) apply(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Having trouble reaching the game.");
          if (err instanceof Error && err.message.includes("doesn't match")) clearStoredHostCode();
        }
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), POLL_MS);
      }
    };
    void pull();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, code, apply]);
  return { view, error, setError, apply };
}

function send(code: string, body: Record<string, unknown>, apply: (view: HostView) => void, setError: (value: string | null) => void) {
  return postJson<HostView>("/api/winter-games/host", body, { [HOST_CODE_HEADER]: code }).then(apply).catch((err: unknown) => {
    setError(err instanceof Error ? err.message : "Try again.");
  });
}

function Lobby({ view, code, apply, setError }: ActionProps) {
  const unassigned = view.players.filter((player) => !player.team);
  return (
    <section className="wg-card">
      <div className="wg-row">
        <button className="wg-btn ice" type="button" onClick={() => send(code, { type: "makeTeams" }, apply, setError)}>Make teams</button>
        <label>
          Starting team{" "}
          <select className="wg-inline" aria-label="Starting team" value={view.startTeam} onChange={(event) => send(code, { type: "startTeam", team: event.target.value }, apply, setError)}>
            {TEAMS.map((team) => <option key={team} value={team}>{TEAM_META[team].name}</option>)}
          </select>
        </label>
      </div>
      <div className="wg-teams">
        {view.teams.map((team) => (
          <div
            key={team.id}
            className="wg-team"
            style={{ borderColor: team.color }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              const playerId = event.dataTransfer.getData("text/plain");
              if (playerId) void send(code, { type: "movePlayer", playerId, team: team.id }, apply, setError);
            }}
          >
            <h2><span aria-hidden="true">{team.icon}</span> {team.name}</h2>
            {team.members.map((member) => (
              <PlayerChip key={member.id} id={member.id} name={member.nickname} team={team.id} code={code} apply={apply} setError={setError} />
            ))}
          </div>
        ))}
      </div>
      <section className="wg-team wg-noteam">
        <h2>No team</h2>
        {unassigned.length ? (
          unassigned.map((player) => (
            <PlayerChip key={player.id} id={player.id} name={player.nickname} team={null} code={code} apply={apply} setError={setError} />
          ))
        ) : (
          <p>Everyone has a team.</p>
        )}
      </section>
    </section>
  );
}

function PlayerChip({ id, name, team, code, apply, setError }: { id: string; name: string; team: TeamId | null; code: string; apply: (view: HostView) => void; setError: (value: string | null) => void }) {
  return (
    <div className="wg-member" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", id)}>
      <span className="wg-name">{name}</span>
      <label className="wg-sr">Move {name}</label>
      <select aria-label={`Move ${name}`} value={team ?? ""} onChange={(event) => send(code, { type: "movePlayer", playerId: id, team: event.target.value || null }, apply, setError)}>
        <option value="">No team</option>
        {TEAMS.map((item) => <option key={item} value={item}>{TEAM_META[item].name}</option>)}
      </select>
      <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "remove", playerId: id }, apply, setError)}>Remove</button>
    </div>
  );
}

type ActionProps = { view: HostView; code: string; apply: (view: HostView) => void; setError: (value: string | null) => void };

function TeamSummary({ view }: { view: HostView }) {
  return (
    <p className="wg-summary">
      {view.teams.map((team) => `${team.icon} ${team.name}: ${team.members.map((member) => member.nickname).join(", ") || "empty"}`).join(" · ")}
    </p>
  );
}

function Welcome({ view, code, apply, setError }: ActionProps) {
  const [names, setNames] = useState("");
  return (
    <section className="wg-card">
      <h1>Welcome</h1>
      <p className="wg-lead">Bingo tie-breaker</p>
      <label className="wg-field">
        Tied names
        <textarea aria-label="Tied names" value={names} onChange={(event) => setNames(event.target.value)} />
      </label>
      <button className="wg-btn ice" type="button" onClick={() => send(code, { type: "bingoPick", names: names.split(/[\n,]/) }, apply, setError)}>Random pick</button>
      {view.tiePick ? <p className="wg-code">{view.tiePick}</p> : null}
    </section>
  );
}

function Jeopardy({ view, code, apply, setError }: ActionProps) {
  const game = view.jeopardy;
  return (
    <section className="wg-card">
      <h1>Jeopardy</h1>
      <p className="wg-turn">{game.turnName} picks.</p>
      <Scoreboard scores={game.scores} />
      {game.clue ? (
        <>
          <p className="wg-timer">{game.remainingMs == null ? "" : Math.ceil(game.remainingMs / 1000)}</p>
          <h2>{game.clue.clue}</h2>
          {game.judging && game.clue.answer ? <p>Answer: {game.clue.answer}</p> : null}
          {game.judging && game.answers ? game.answers.map((answer) => (
            <p key={answer.team}>
              {answer.name}: {answer.text || "(no answer)"} {answer.looksRight ? "· looks right" : ""}
              <button type="button" className="wg-btn" onClick={() => send(code, { type: "jeopardyMark", team: answer.team, verdict: "right" }, apply, setError)}>Right</button>
              <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "jeopardyMark", team: answer.team, verdict: "wrong" }, apply, setError)}>Wrong</button>
            </p>
          )) : null}
          <div className="wg-row">
            <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "jeopardyPause" }, apply, setError)}>{game.paused ? "Resume" : "Pause"}</button>
            <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "jeopardyAdd" }, apply, setError)}>+10 seconds</button>
          </div>
        </>
      ) : (
        <div>
          <div className="wg-board">
            {game.categories.map((category) => (
              <div key={category} className="wg-col">
                <p className="wg-cat">{category}</p>
                {game.clues.filter((clue) => clue.category === category).map((clue) => (
                  <button key={clue.id} type="button" className={`wg-btn wg-clue ${clue.used ? "used" : ""}`} disabled={clue.used} onClick={() => send(code, { type: "jeopardyOpen", clueId: clue.id }, apply, setError)}>
                    {clue.value}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <ScoreButtons code={code} apply={apply} setError={setError} type="jeopardyScore" />
          <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "jeopardyEnd" }, apply, setError)}>End Jeopardy</button>
        </div>
      )}
    </section>
  );
}

function Scoreboard({ scores }: { scores: Record<TeamId, number> }) {
  return (
    <div className="wg-scoreboard">
      {TEAMS.map((team) => (
        <p key={team} className="wg-score" style={{ borderColor: TEAM_META[team].color }}>
          <span>{TEAM_META[team].icon} {TEAM_META[team].name}</span>
          <strong>{scores[team]}</strong>
        </p>
      ))}
    </div>
  );
}

function ScoreButtons({ code, apply, setError, type }: { code: string; apply: (view: HostView) => void; setError: (value: string | null) => void; type: string }) {
  return (
    <div className="wg-adjust">
      {TEAMS.map((team) => (
        <div key={team}>
          <button type="button" className="wg-btn ice" onClick={() => send(code, { type, team, delta: 100 }, apply, setError)}>+ {TEAM_META[team].label}</button>
          <button type="button" className="wg-btn ice" onClick={() => send(code, { type, team, delta: -100 }, apply, setError)}>− {TEAM_META[team].label}</button>
        </div>
      ))}
    </div>
  );
}

function Survey({ view, code, apply, setError }: ActionProps) {
  const game = view.survey;
  return (
    <section className="wg-card">
      <h1>Survey Says</h1>
      <Scoreboard scores={game.scores} />
      <p>{game.finished} of {game.total} finished.</p>
      <div className="wg-row">
        <button type="button" className="wg-btn" onClick={() => send(code, { type: "surveyStart" }, apply, setError)}>Start survey</button>
        <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "surveyClose" }, apply, setError)}>Close survey</button>
        <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "surveyNext" }, apply, setError)}>Next prompt</button>
        <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "surveyFlip" }, apply, setError)}>Flip next answer</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "surveyEnd" }, apply, setError)}>End</button>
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
                <button key={slot.index} type="button" className="wg-btn ice" onClick={() => send(code, { type: "surveyConfirm", team: team.team, slot: slot.index }, apply, setError)}>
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
                  <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "surveyMerge", prompt: group.index, from: answer.label, into: group.answers[index - 1]?.label }, apply, setError)}>
                    Merge with the one above
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )) : null}
      <ScoreButtons code={code} apply={apply} setError={setError} type="surveyScore" />
    </section>
  );
}

function snowStep(phase: string, step: "start" | "vote" | "reveal" | "next"): string {
  const next = phase === "setup" ? "start" : phase === "draw" || phase === "gallery" ? "vote" : phase === "vote" ? "reveal" : phase === "reveal" ? "next" : "";
  return step === next ? "wg-btn" : "wg-btn ice";
}

function Snowman({ view, code, apply, setError }: ActionProps) {
  const game = view.snowman;
  const [prompt, setPrompt] = useState(game.prompt);
  return (
    <section className="wg-card">
      <h1>Snowman</h1>
      <label className="wg-field">
        Rounds
        <select aria-label="Rounds" value={game.rounds} onChange={(event) => send(code, { type: "snowRounds", rounds: Number(event.target.value) }, apply, setError)}>
          {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </label>
      <label className="wg-field">
        Prompt
        <input aria-label="Prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
      </label>
      <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "snowPrompt", prompt }, apply, setError)}>Use this prompt</button>
      <div className="wg-row">
        {game.prompts.map((item) => (
          <button key={item} type="button" className="wg-btn ice" onClick={() => { setPrompt(item); void send(code, { type: "snowPrompt", prompt: item }, apply, setError); }}>{item}</button>
        ))}
      </div>
      <div className="wg-steps">
        <div className="wg-row">
          <button type="button" className={snowStep(game.phase, "start")} disabled={game.phase !== "setup"} onClick={() => send(code, { type: "snowStart" }, apply, setError)}>Start</button>
          <button type="button" className="wg-btn ice" disabled={game.phase !== "draw"} onClick={() => send(code, { type: "snowAdd" }, apply, setError)}>+30 seconds</button>
        </div>
        <div className="wg-row">
          <button type="button" className={snowStep(game.phase, "vote")} disabled={game.phase !== "draw" && game.phase !== "gallery"} onClick={() => send(code, { type: "snowVote" }, apply, setError)}>Open voting</button>
          <button type="button" className="wg-btn ice" disabled={game.phase !== "vote"} onClick={() => send(code, { type: "snowCloseVote" }, apply, setError)}>Close voting</button>
          <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "snowGallery" }, apply, setError)}>Show gallery</button>
        </div>
        <div className="wg-row">
          <button type="button" className={snowStep(game.phase, "reveal")} disabled={game.phase !== "vote"} onClick={() => send(code, { type: "snowReveal" }, apply, setError)}>Reveal</button>
        </div>
        <div className="wg-row">
          <button type="button" className={snowStep(game.phase, "next")} disabled={game.phase !== "reveal"} onClick={() => send(code, { type: "snowNext" }, apply, setError)}>Next round</button>
          <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "snowEnd" }, apply, setError)}>End</button>
        </div>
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

function Race({ view, code, apply, setError }: ActionProps) {
  const game = view.race;
  return (
    <section className="wg-card">
      <h1>Race to the North Pole</h1>
      {game.boardError ? <p className="wg-error">{game.boardError}</p> : null}
      <p>{game.message}</p>
      <p>Turn: {game.turnName}. {game.lastRoll ? `Last roll ${game.lastRoll}.` : ""}</p>
      <RaceBoard layout={game.layout} positions={game.positions} />
      {game.challenge ? (
        <>
          <p className="wg-timer">{Math.ceil(game.challenge.remainingMs / 1000)}</p>
          <h2>{game.challenge.prompt}</h2>
          {game.challenge.answer ? <p>Answer: {game.challenge.answer} {game.challenge.looksRight ? "· looks right" : ""}</p> : null}
          {game.challenge.examples.length ? <p>Examples: {game.challenge.examples.join(", ")}</p> : null}
          {game.challenge.response ? <p>Team wrote: {game.challenge.response}</p> : null}
          <button type="button" className="wg-btn" onClick={() => send(code, { type: "raceJudge", verdict: "right" }, apply, setError)}>Right</button>
          <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "raceJudge", verdict: "wrong" }, apply, setError)}>Wrong</button>
        </>
      ) : null}
      <div className="wg-row">
        <button type="button" className="wg-btn" onClick={() => send(code, { type: "raceStart" }, apply, setError)}>Start</button>
        <button type="button" className="wg-btn ice" onClick={() => send(code, { type: "raceSkip" }, apply, setError)}>Skip turn</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "raceAgain" }, apply, setError)}>Play again</button>
        <button type="button" className="wg-btn wg-warn" onClick={() => send(code, { type: "raceEnd" }, apply, setError)}>End race</button>
      </div>
      {TEAMS.map((team) => (
        <label key={team} className="wg-field">
          Move {TEAM_META[team].name} to square
          <input aria-label={`Move ${TEAM_META[team].name}`} type="number" min={0} max={30} defaultValue={game.positions[team]} onBlur={(event) => send(code, { type: "raceMove", team, square: Number(event.target.value) }, apply, setError)} />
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
      <p><span aria-hidden="true">🏆 </span>Jeopardy: {results.jeopardy.winners.map((team) => TEAM_META[team].name).join(" and ") || "Not played"}</p>
      <p><span aria-hidden="true">🏆 </span>Survey Says: {results.survey.winners.map((team) => TEAM_META[team].name).join(" and ") || "Not played"}</p>
      <p><span aria-hidden="true">🏆 </span>Race: {results.race.winner ? TEAM_META[results.race.winner].name : "Not played"}</p>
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
