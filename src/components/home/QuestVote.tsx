"use client";

import { useEffect, useRef, useState } from "react";

import {
  characterName,
  isCharacterId,
  QUEST_CHARACTERS,
  votePercent,
  type CharacterId,
  type VoteCounts,
} from "@/lib/quest-vote/characters";

type Phase =
  | { kind: "loading" }
  | { kind: "open"; message?: string }
  | { kind: "results"; counts: VoteCounts; total: number; choice: CharacterId; notice?: string }
  | { kind: "error"; message: string };

type VoteRequest = {
  path: string;
  storageKey: string;
};

function voteRequest(): VoteRequest {
  const params = new URLSearchParams(window.location.search);
  const query = new URLSearchParams();
  const previewTest = params.get("ns") === "preview-test";
  if (previewTest) query.set("ns", "preview-test");
  if (params.get("fail") === "1") query.set("fail", "1");
  const qs = query.toString();
  return {
    path: `/api/quest-vote${qs ? `?${qs}` : ""}`,
    storageKey: previewTest ? "conington-quest-vote-preview-test" : "conington-quest-vote",
  };
}

type StoredVote = {
  voterId: string;
  choice: CharacterId | null;
};

function readStored(storageKey: string): StoredVote {
  const blank = (): StoredVote => {
    const voterId = crypto.randomUUID();
    localStorage.setItem(storageKey, JSON.stringify({ voterId }));
    return { voterId, choice: null };
  };
  try {
    const raw = localStorage.getItem(storageKey);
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

function remember(storageKey: string, vote: StoredVote) {
  localStorage.setItem(storageKey, JSON.stringify(vote));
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
  notice?: string;
}> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("Voting is down for a minute. Please try again.");
  }
  const record = body as { error?: unknown; counts?: unknown; total?: unknown; choice?: unknown };
  if (response.status === 409 && typeof record.error === "string" && isCounts(record.counts)) {
    const blocked = record.choice == null ? null : isCharacterId(record.choice) ? record.choice : null;
    if (blocked && typeof record.total === "number") {
      return { counts: record.counts, total: record.total, choice: blocked, notice: record.error };
    }
  }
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
    const request = voteRequest();
    const stored = readStored(request.storageKey);
    let cancel = false;
    (async () => {
      try {
        const response = await fetch(request.path, { cache: "no-store" });
        const payload = await readPayload(response);
        if (cancel) return;
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember(request.storageKey, { voterId: stored.voterId, choice });
          setPhase({
            kind: "results",
            counts: payload.counts,
            total: payload.total,
            choice,
            notice: payload.notice,
          });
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
    const request = voteRequest();
    const stored = readStored(request.storageKey);
    setPending(characterId);
    try {
      const response = await fetch(request.path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ characterId, voterId: stored.voterId }),
      });
      const payload = await readPayload(response);
      const choice = payload.choice ?? characterId;
      remember(request.storageKey, { voterId: stored.voterId, choice });
      setPhase({
        kind: "results",
        counts: payload.counts,
        total: payload.total,
        choice,
        notice: payload.notice,
      });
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
    const request = voteRequest();
    const stored = readStored(request.storageKey);
    void (async () => {
      try {
        const response = await fetch(request.path, { cache: "no-store" });
        const payload = await readPayload(response);
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember(request.storageKey, { voterId: stored.voterId, choice });
          setPhase({
            kind: "results",
            counts: payload.counts,
            total: payload.total,
            choice,
            notice: payload.notice,
          });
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
    const name = characterName(phase.choice);
    return (
      <div className="quest-results">
        {intro}
        <div className="tally" aria-live="polite">
          <div className="tally-top">
            <h3>{phase.notice ?? `Thanks for voting for ${name}!`}</h3>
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
    <div className="vote-stack">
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
              aria-label={`Vote for ${character.name}, ${character.role}`}
              aria-pressed={pending === character.id}
              disabled={pending !== null}
              onClick={() => void vote(character.id)}
            >
              <span className="bname">{character.name}</span>
              <span className="bcls">{character.role}</span>
              <span className="vote-tag" aria-hidden="true">
                Vote
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
