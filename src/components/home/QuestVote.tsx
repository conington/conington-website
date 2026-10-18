"use client";

import { useEffect, useRef, useState } from "react";

import {
  isCharacterId,
  QUEST_CHARACTERS,
  votePercent,
  type CharacterId,
  type VoteCounts,
} from "@/lib/quest-vote/characters";

const STORAGE_KEY = "conington-quest-vote";

type Phase =
  | { kind: "loading" }
  | { kind: "open"; message?: string }
  | { kind: "results"; counts: VoteCounts; total: number; choice: CharacterId }
  | { kind: "error"; message: string };

type StoredVote = {
  voterId: string;
  choice: CharacterId | null;
};

function readStored(): StoredVote {
  const blank = (): StoredVote => {
    const voterId = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ voterId }));
    return { voterId, choice: null };
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blank();
    const parsed = JSON.parse(raw) as { voterId?: unknown; choice?: unknown };
    if (typeof parsed.voterId !== "string" || !/^[0-9a-f-]{36}$/i.test(parsed.voterId)) return blank();
    return {
      voterId: parsed.voterId,
      choice: isCharacterId(parsed.choice) ? parsed.choice : null,
    };
  } catch {
    return blank();
  }
}

function remember(vote: StoredVote) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vote));
}

function isCounts(value: unknown): value is VoteCounts {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return QUEST_CHARACTERS.every((character) => {
    const count = record[character.id];
    return typeof count === "number" && Number.isFinite(count) && count >= 0;
  });
}

async function readPayload(response: Response): Promise<{
  counts: VoteCounts;
  total: number;
  choice: CharacterId | null;
}> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("Voting is down for a minute. Please try again.");
  }
  const record = body as { error?: unknown; counts?: unknown; total?: unknown; choice?: unknown };
  if (!response.ok || typeof record.error === "string") {
    throw new Error(
      typeof record.error === "string" ? record.error : "Voting is down for a minute. Please try again.",
    );
  }
  if (!isCounts(record.counts) || typeof record.total !== "number") {
    throw new Error("Voting is down for a minute. Please try again.");
  }
  const choice = record.choice == null ? null : isCharacterId(record.choice) ? record.choice : null;
  if (record.choice != null && choice == null) {
    throw new Error("Voting is down for a minute. Please try again.");
  }
  return { counts: record.counts, total: record.total, choice };
}

export function QuestVote() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [pending, setPending] = useState<CharacterId | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const stored = readStored();
    let cancel = false;
    (async () => {
      try {
        const response = await fetch("/api/quest-vote", { cache: "no-store" });
        const payload = await readPayload(response);
        if (cancel) return;
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember({ voterId: stored.voterId, choice });
          setPhase({ kind: "results", counts: payload.counts, total: payload.total, choice });
        } else {
          setPhase({ kind: "open" });
        }
      } catch (error) {
        if (cancel) return;
        setPhase({
          kind: "error",
          message: error instanceof Error ? error.message : "Voting is down for a minute. Please try again.",
        });
      }
    })();
    return () => {
      cancel = true;
    };
  }, []);

  async function vote(characterId: CharacterId) {
    if (phase.kind !== "open" || busy.current) return;
    busy.current = true;
    const stored = readStored();
    setPending(characterId);
    try {
      const response = await fetch("/api/quest-vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ characterId, voterId: stored.voterId }),
      });
      const payload = await readPayload(response);
      const choice = payload.choice ?? characterId;
      remember({ voterId: stored.voterId, choice });
      setPhase({ kind: "results", counts: payload.counts, total: payload.total, choice });
    } catch (error) {
      setPhase({
        kind: "open",
        message: error instanceof Error ? error.message : "Voting is down for a minute. Please try again.",
      });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  function retry() {
    setPhase({ kind: "loading" });
    const stored = readStored();
    void (async () => {
      try {
        const response = await fetch("/api/quest-vote", { cache: "no-store" });
        const payload = await readPayload(response);
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember({ voterId: stored.voterId, choice });
          setPhase({ kind: "results", counts: payload.counts, total: payload.total, choice });
        } else {
          setPhase({ kind: "open" });
        }
      } catch (error) {
        setPhase({
          kind: "error",
          message: error instanceof Error ? error.message : "Voting is down for a minute. Please try again.",
        });
      }
    })();
  }

  const intro = (
    <div className="intro">
      <p>Seven characters. One vote.</p>
      <p className="small" id="poll-note">
        Mittens comes with Ari, so Mittens is not on the ballot.
      </p>
    </div>
  );

  if (phase.kind === "results") {
    const noun = phase.total === 1 ? "vote" : "votes";
    return (
      <div className="quest-results">
        {intro}
        <div className="tally" aria-live="polite">
          <div className="tally-top">
            <h3>Thanks for voting!</h3>
            <span className="stamp">
              {phase.total} {noun}
            </span>
          </div>
          <ul className="race">
            {QUEST_CHARACTERS.map((character) => {
              const count = phase.counts[character.id];
              const percent = votePercent(count, phase.total);
              const yours = character.id === phase.choice;
              return (
                <li key={character.id} className={yours ? "is-you" : undefined}>
                  <span className="who">
                    {character.name}
                    {yours ? <span className="your-vote"> Your vote</span> : null}
                  </span>
                  <span className="track">
                    <span className="fill" style={{ width: `${percent}%` }} />
                  </span>
                  <span className="num">
                    {percent}%<i> · {count}</i>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <>
      {intro}
      {phase.kind === "loading" ? (
        <p className="vote-status">Loading the vote…</p>
      ) : phase.kind === "error" ? (
        <div className="vote-status" role="alert">
          <p>{phase.message}</p>
          <button type="button" className="btn-vote" onClick={retry}>
            Try again
          </button>
        </div>
      ) : (
        <div className="ballots" role="group" aria-labelledby="poll-h">
          <p className="vote-prompt" id="vote-prompt">
            Cast your vote
          </p>
          {phase.message ? (
            <p className="vote-status" role="alert">
              {phase.message}
            </p>
          ) : null}
          {QUEST_CHARACTERS.map((character) => (
            <button
              key={character.id}
              type="button"
              className="ballot"
              aria-pressed={pending === character.id}
              disabled={pending !== null}
              onClick={() => void vote(character.id)}
            >
              <span className="bname">{character.name}</span>
              <span className="bcls">{character.role}</span>
              <span className="vote-tag">Vote</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
