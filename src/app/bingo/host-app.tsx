"use client";

import { useCallback, useEffect, useState } from "react";

import { HOST_POLL_MS } from "@/lib/bingo/constants";
import type { HostActionName, HostView, HostWord } from "@/lib/bingo/view-types";
import { HOST_CODE_HEADER } from "@/lib/fall-fest/constants";
import {
  RequestError,
  clearStoredHostCode,
  getJson,
  postJson,
  useHostCode,
  useHydrated,
  writeStoredHostCode,
} from "./client";
import { CageMark, Dauber } from "./decorations";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const { view, error, setError, apply } = useHostPoll(code, hydrated && hostCodeConfigured);

  if (!hostCodeConfigured) {
    return (
      <main className="bb-sheet bb-sheet-host">
        <p className="bb-hall">Caller&apos;s board</p>
        <h1 className="bb-title">The host code isn&apos;t on the board yet</h1>
        <p className="bb-lede">
          Add FALL_FEST_HOST_CODE in the project settings, then refresh this page. The board stays locked until
          then.
        </p>
      </main>
    );
  }

  return (
    <main className="bb-sheet bb-sheet-host">
      {error ? (
        <p className="bb-error" role="alert">
          {error}
        </p>
      ) : null}
      {!hydrated || (code && !view && !error) ? <p className="bb-lede">Opening the board…</p> : null}
      {hydrated && !code ? (
        <HostGate
          onUnlocked={(nextCode, nextView) => {
            writeStoredHostCode(nextCode);
            apply(nextView);
          }}
          onError={setError}
        />
      ) : null}
      {view && code ? (
        <HostBoard
          view={view}
          code={code}
          onError={setError}
          onView={apply}
          onLock={() => {
            clearStoredHostCode();
            setError(null);
          }}
        />
      ) : null}
    </main>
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
    const headers = { [HOST_CODE_HEADER]: code };
    const pull = async () => {
      try {
        const next = await getJson<HostView>("/api/bingo/host", headers);
        if (!cancelled) apply(next);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof RequestError && err.status === 401) clearStoredHostCode();
        setError(err instanceof Error ? err.message : "Having trouble reaching the booth. Retrying…");
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void pull(), document.hidden ? 12_000 : HOST_POLL_MS);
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

function HostGate({
  onUnlocked,
  onError,
}: {
  onUnlocked: (code: string, view: HostView) => void;
  onError: (message: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <>
      <p className="bb-hall">Caller&apos;s board</p>
      <h1 className="bb-title">Enter the host code</h1>
      <p className="bb-lede">This stays in this browser tab. Players never see it, and clues stay on this screen.</p>
      <form
        className="bb-form"
        onSubmit={(event) => {
          event.preventDefault();
          const nextCode = draft.trim();
          if (!nextCode || pending) return;
          setPending(true);
          onError(null);
          void getJson<HostView>("/api/bingo/host", { [HOST_CODE_HEADER]: nextCode })
            .then((nextView) => onUnlocked(nextCode, nextView))
            .catch((err: unknown) => {
              onError(err instanceof Error ? err.message : "That code didn't work.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="bb-label" htmlFor="bingo-host-code">
          Secret code
          <input
            id="bingo-host-code"
            className="bb-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
        </label>
        <button className="bb-btn" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Open the board"}
        </button>
      </form>
    </>
  );
}

function HostBoard({
  view,
  code,
  onError,
  onView,
  onLock,
}: {
  view: HostView;
  code: string;
  onError: (message: string | null) => void;
  onView: (view: HostView) => void;
  onLock: () => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const headers = { [HOST_CODE_HEADER]: code };
  const called = view.words
    .filter((word) => word.calledAt != null)
    .sort((a, b) => (a.calledAt ?? 0) - (b.calledAt ?? 0));
  const remaining = view.words.filter((word) => word.calledAt == null);

  function run(action: HostActionName, wordId?: number) {
    const key = wordId == null ? action : `${action}:${wordId}`;
    setPending(key);
    setConfirmReset(false);
    onError(null);
    void postJson<{ view: HostView }>("/api/bingo/host", { action, wordId }, headers)
      .then((result) => onView(result.view))
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "That didn't work.");
      })
      .finally(() => setPending(null));
  }

  async function copyClue(word: HostWord) {
    try {
      await navigator.clipboard.writeText(word.clue);
      setCopiedId(word.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === word.id ? null : current));
      }, 1600);
    } catch {
      onError("Couldn't copy that clue. Select the text and copy it by hand.");
    }
  }

  const latestId = called.length > 0 ? called[called.length - 1]?.id : null;
  const claims = presentClaims(view);

  return (
    <>
      <header className="bb-mast">
        <div>
          <p className="bb-hall">Caller&apos;s board</p>
          <h1 className="bb-title">Spooky Bingo</h1>
        </div>
        <button className="bb-text-btn" type="button" onClick={onLock}>
          Lock this screen
        </button>
      </header>
      <p className="bb-count">
        <strong>{view.playerCount}</strong> {view.playerCount === 1 ? "player" : "players"} seated
        <span className="bb-dot" aria-hidden="true">
          ·
        </span>
        <strong>{view.calledCount}</strong> called
        <span className="bb-dot" aria-hidden="true">
          ·
        </span>
        <span className="bb-cage-line">
          <CageMark />
          <strong>{view.remainingCount}</strong> still in the cage
        </span>
      </p>

      <section className="bb-panel">
        <h2 className="bb-h2">Confirmed</h2>
        {claims.confirmed.length === 0 ? <p className="bb-muted">No one has stamped a bingo.</p> : null}
        <ol className="bb-results">
          {claims.confirmed.map((winner) => (
            <li key={`${winner.name}-${winner.at}`}>
              <span>{winner.name}</span>
              <span>
                {winner.line}
                {winner.retried ? <span className="bb-claim-note">Rejected, then confirmed</span> : null}
              </span>
              <time dateTime={new Date(winner.at).toISOString()}>{formatWhen(winner.at)}</time>
            </li>
          ))}
        </ol>
      </section>

      <section className="bb-panel">
        <h2 className="bb-h2">Rejected claims</h2>
        {claims.rejected.length === 0 ? <p className="bb-muted">None yet.</p> : null}
        <ol className="bb-results">
          {claims.rejected.map((claim, index) => (
            <li key={`${claim.name}-${claim.at}-${index}`}>
              <span>{claim.name}</span>
              <span>{claim.line}</span>
              <time dateTime={new Date(claim.at).toISOString()}>{formatWhen(claim.at)}</time>
            </li>
          ))}
        </ol>
      </section>

      <div className="bb-board">
        <section className="bb-panel">
          <h2 className="bb-h2">Still to call</h2>
          {remaining.length === 0 ? <p className="bb-muted">Every word has been called.</p> : null}
          <div className="bb-words bb-words-open">
            {remaining.map((word) => (
              <WordCard
                key={word.id}
                word={word}
                pending={pending}
                copied={copiedId === word.id}
                latest={false}
                onCall={() => run("call", word.id)}
                onUndo={() => run("uncall", word.id)}
                onCopy={() => void copyClue(word)}
              />
            ))}
          </div>
        </section>

        <section className="bb-panel bb-called">
          <h2 className="bb-h2">Called</h2>
          {called.length === 0 ? (
            <p className="bb-muted">Nothing called yet. Copy a clue into Webex, then mark it called.</p>
          ) : null}
          <div className="bb-words">
            {called.map((word) => (
              <WordCard
                key={word.id}
                word={word}
                pending={pending}
                copied={copiedId === word.id}
                latest={word.id === latestId}
                onCall={() => run("call", word.id)}
                onUndo={() => run("uncall", word.id)}
                onCopy={() => void copyClue(word)}
              />
            ))}
          </div>
        </section>
      </div>

      <div className="bb-reset">
        {confirmReset ? (
          <div className="bb-confirm" role="group" aria-label="Confirm reset">
            <p>This clears called words, cards, claims, and players.</p>
            <button className="bb-btn bb-btn-stamp" type="button" disabled={pending === "reset"} onClick={() => run("reset")}>
              {pending === "reset" ? "Clearing…" : "Yes, clear the night"}
            </button>
            <button className="bb-btn bb-btn-quiet" type="button" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="bb-btn bb-btn-quiet" type="button" onClick={() => setConfirmReset(true)}>
            Clear the night
          </button>
        )}
      </div>
    </>
  );
}

function WordCard({
  word,
  pending,
  copied,
  latest,
  onCall,
  onUndo,
  onCopy,
}: {
  word: HostWord;
  pending: string | null;
  copied: boolean;
  latest: boolean;
  onCall: () => void;
  onUndo: () => void;
  onCopy: () => void;
}) {
  const called = word.calledAt != null;
  const busy = pending != null;
  return (
    <article className={called ? "bb-word bb-word-called" : "bb-word bb-word-open"}>
      <div className="bb-word-main">
        <h3>
          {called ? <Dauber index={word.id} tick /> : null}
          {word.word}
        </h3>
        <p>{word.clue}</p>
        {called && word.calledAt != null ? (
          <p className="bb-called-at">
            Called {formatWhen(word.calledAt)}
            {latest ? <span className="bb-last">Last</span> : null}
          </p>
        ) : null}
      </div>
      <div className="bb-word-actions">
        <button className="bb-btn bb-btn-quiet bb-btn-tight" type="button" onClick={onCopy}>
          {copied ? "Copied" : "Copy"}
        </button>
        {called ? (
          <button className="bb-btn bb-btn-quiet bb-btn-tight" type="button" disabled={busy} onClick={onUndo}>
            {pending === `uncall:${word.id}` ? "Undoing…" : "Undo"}
          </button>
        ) : (
          <button className="bb-btn bb-btn-tight" type="button" disabled={busy} onClick={onCall}>
            {pending === `call:${word.id}` ? "Calling…" : "Call"}
          </button>
        )}
      </div>
    </article>
  );
}

function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(ms);
}

function claimKey(name: string, line: string): string {
  return `${name}\n${line}`;
}

/**
 * A false claim stays in the log when that line is later confirmed.
 * Show the line once, under the outcome that stands.
 */
function presentClaims(view: HostView): {
  confirmed: Array<HostView["winners"][number] & { retried: boolean }>;
  rejected: HostView["failedClaims"];
} {
  const confirmedKeys = new Set(view.winners.map((winner) => claimKey(winner.name, winner.line)));
  return {
    confirmed: view.winners.map((winner) => ({
      ...winner,
      retried: view.failedClaims.some((claim) => claimKey(claim.name, claim.line) === claimKey(winner.name, winner.line)),
    })),
    rejected: view.failedClaims.filter((claim) => !confirmedKeys.has(claimKey(claim.name, claim.line))),
  };
}
