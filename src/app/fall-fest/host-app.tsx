"use client";

import { useEffect, useRef, useState } from "react";

import type { HostHubPayload } from "@/lib/fall-fest/host-hub";
import {
  HOST_CODE_HEADER,
  RequestError,
  clearStoredHostCode,
  getJson,
  useHostCode,
  useHydrated,
  writeStoredHostCode,
} from "./client";
import { Booth, type FestTone } from "./game-card";

export function HostApp({ hostCodeConfigured }: { hostCodeConfigured: boolean }) {
  const hydrated = useHydrated();
  const code = useHostCode();
  const [dashboard, setDashboard] = useState<HostHubPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !hostCodeConfigured || !code || dashboard) return;
    let cancelled = false;
    void getJson<HostHubPayload>("/api/fall-fest/host", { [HOST_CODE_HEADER]: code })
      .then((next) => {
        if (!cancelled) setDashboard(next);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "That code didn't work.");
        clearStoredHostCode();
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, hostCodeConfigured, code, dashboard]);

  if (!hostCodeConfigured) {
    return (
      <main className="ff-shell ff-host-shell">
        <p className="ff-kicker">Host booth</p>
        <h1 className="ff-title">The host code isn&apos;t configured yet</h1>
        <p className="ff-sub">
          Add FALL_FEST_HOST_CODE in the project settings, then refresh this page. Host links stay locked until
          then.
        </p>
      </main>
    );
  }

  const unlocked = Boolean(code && dashboard);

  return (
    <main className="ff-shell ff-host-shell">
      {error ? (
        <p className="ff-error" role="alert">
          {error}
        </p>
      ) : null}
      {!hydrated || (code && !dashboard && !error) ? <p className="ff-sub">Checking the booth…</p> : null}
      {hydrated && !code ? (
        <HostGate
          onUnlocked={(nextCode, nextDashboard) => {
            writeStoredHostCode(nextCode);
            setDashboard(nextDashboard);
            setError(null);
          }}
          onError={setError}
        />
      ) : null}
      {unlocked && dashboard ? (
        <Dashboard
          dashboard={dashboard}
          onLock={() => {
            clearStoredHostCode();
            setDashboard(null);
            setError(null);
          }}
        />
      ) : null}
    </main>
  );
}

function HostGate({
  onUnlocked,
  onError,
}: {
  onUnlocked: (code: string, dashboard: HostHubPayload) => void;
  onError: (message: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <>
      <p className="ff-kicker">Host booth</p>
      <h1 className="ff-title">Enter the host code</h1>
      <p className="ff-sub">This stays in this browser tab. The game links open after the code checks out.</p>
      <form
        className="ff-form"
        onSubmit={(event) => {
          event.preventDefault();
          const nextCode = draft.trim();
          if (!nextCode || pending) return;
          setPending(true);
          onError(null);
          void getJson<HostHubPayload>("/api/fall-fest/host", { [HOST_CODE_HEADER]: nextCode })
            .then((next) => onUnlocked(nextCode, next))
            .catch((err: unknown) => {
              if (err instanceof RequestError) onError(err.message);
              else onError(err instanceof Error ? err.message : "That code didn't work.");
            })
            .finally(() => setPending(false));
        }}
      >
        <label className="ff-label" htmlFor="fest-host-code">
          Secret code
          <input
            id="fest-host-code"
            className="ff-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
          />
        </label>
        <button className="ff-btn" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Open the booth"}
        </button>
      </form>
    </>
  );
}

function Dashboard({ dashboard, onLock }: { dashboard: HostHubPayload; onLock: () => void }) {
  const shareUrl = dashboard.playerHub.url;
  const [copied, setCopied] = useState(false);
  const [closing, setClosing] = useState(false);
  const confirmRef = useRef<HTMLParagraphElement>(null);
  const booths = dashboard.games.filter((game) => game.tone !== "escape");
  const escape = dashboard.games.find((game) => game.tone === "escape");

  useEffect(() => {
    if (closing) confirmRef.current?.focus();
  }, [closing]);

  return (
    <>
      <header className="ff-top">
        <p className="ff-kicker">Host booth</p>
        <h1 className="ff-title">Run the fair</h1>
      </header>
      <section className="ff-share">
        <h2>{dashboard.playerHub.label}</h2>
        <p>{dashboard.playerHub.note}</p>
        <p className="ff-url">{shareUrl}</p>
        <div className="ff-actions">
          <button
            className="ff-stamp ff-stamp-btn"
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(shareUrl).then(
                () => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                },
                () => setCopied(false),
              );
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        <div className="ff-close">
          {closing ? (
            <div
              className="ff-close-confirm"
              role="group"
              aria-labelledby="ff-close-question"
              onKeyDown={(event) => {
                if (event.key === "Escape") setClosing(false);
              }}
            >
              <p id="ff-close-question" ref={confirmRef} tabIndex={-1}>
                Close the games for everyone?
              </p>
              <div className="ff-close-choices">
                <button className="ff-close-yes" type="button" onClick={onLock}>
                  Close the games
                </button>
                <button className="ff-close-no" type="button" onClick={() => setClosing(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button className="ff-close-btn" type="button" onClick={() => setClosing(true)}>
              Close the games
            </button>
          )}
        </div>
      </section>
      <div className="ff-host-grid">
        {booths.map((game) => (
          <Booth
            key={game.href}
            href={game.href}
            tone={toneOf(game.tone)}
            title={game.title}
            description={game.note}
            action={game.action}
            detail={game.codeNote}
          />
        ))}
      </div>
      {escape ? (
        <p className="ff-side-link">
          <a href={escape.href}>{escape.title}</a>
          <span>{escape.note}</span>
        </p>
      ) : null}
    </>
  );
}

function toneOf(tone: string): FestTone {
  if (tone === "trivia" || tone === "doodles" || tone === "bingo" || tone === "escape") return tone;
  return "bingo";
}
