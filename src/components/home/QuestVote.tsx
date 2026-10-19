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
  | { kind: "results"; choice: CharacterId; notice?: string }
  | { kind: "error"; message: string };

type Tally = { counts: VoteCounts; total: number };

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

function tickerItems(counts: VoteCounts, total: number) {
  return QUEST_CHARACTERS.map((character) => {
    const count = counts[character.id];
    const percent = votePercent(count, total);
    const votes = count === 1 ? "vote" : "votes";
    return (
      <li key={character.id} aria-label={`${character.name}, ${count} ${votes}, ${percent} percent`}>
        <span className="who" aria-hidden="true">
          {character.name}
        </span>
        <span className="num" aria-hidden="true">
          {count}
        </span>
        <span className="pct" aria-hidden="true">
          {percent}%
        </span>
      </li>
    );
  });
}

function VoteTicker({ counts, total }: Tally) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let observer: IntersectionObserver | undefined;
    if (!reduce) {
      const start = () => node.classList.add("is-running");
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              start();
              observer?.disconnect();
            }
          },
          { threshold: 0.4 },
        );
        observer.observe(node);
      } else {
        start();
      }
    }
    const toggle = () => {
      if (reduce) return;
      const paused = node.classList.toggle("is-paused");
      node.setAttribute("aria-pressed", paused ? "true" : "false");
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      toggle();
    };
    node.addEventListener("click", toggle);
    node.addEventListener("keydown", onKey);
    return () => {
      observer?.disconnect();
      node.removeEventListener("click", toggle);
      node.removeEventListener("keydown", onKey);
    };
  }, [counts, total]);

  const noun = total === 1 ? "vote" : "votes";
  return (
    <div className="ticker" role="region" aria-labelledby="tally-h" tabIndex={0} aria-pressed="false" ref={ref}>
      <p className="ticker-label" id="tally-h">
        {total} {noun}
      </p>
      <div className="ticker-viewport">
        <div className="ticker-track">
          <ul className="ticker-row">{tickerItems(counts, total)}</ul>
          <ul className="ticker-row" aria-hidden="true">
            {tickerItems(counts, total)}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function QuestVote() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [tally, setTally] = useState<Tally | null>(null);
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
        setTally({ counts: payload.counts, total: payload.total });
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember(request.storageKey, { voterId: stored.voterId, choice });
          setPhase({ kind: "results", choice, notice: payload.notice });
        } else {
          setPhase({ kind: "open" });
        }
      } catch (error) {
        if (cancel) return;
        setTally(null);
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
      setTally({ counts: payload.counts, total: payload.total });
      setPhase({ kind: "results", choice, notice: payload.notice });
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
    setTally(null);
    const request = voteRequest();
    const stored = readStored(request.storageKey);
    void (async () => {
      try {
        const response = await fetch(request.path, { cache: "no-store" });
        const payload = await readPayload(response);
        setTally({ counts: payload.counts, total: payload.total });
        const choice = payload.choice ?? stored.choice;
        if (choice) {
          remember(request.storageKey, { voterId: stored.voterId, choice });
          setPhase({ kind: "results", choice, notice: payload.notice });
        } else {
          setPhase({ kind: "open" });
        }
      } catch (error) {
        setTally(null);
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

  return (
    <div className="quest-vote">
      {phase.kind === "results" ? (
        <p className="vote-thanks" aria-live="polite">
          {phase.notice ?? `Thanks for voting for ${characterName(phase.choice)}!`}
        </p>
      ) : (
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
      )}
      {tally ? <VoteTicker counts={tally.counts} total={tally.total} /> : null}
    </div>
  );
}
