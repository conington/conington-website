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
import { InvitationPumpkin } from "./decorations";
import { ProgramEntry } from "./program-entry";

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
      <main className="ff-sheet">
        <p className="ff-kicker">Host&apos;s copy</p>
        <h1 className="ff-title ff-title-long">The host code isn&apos;t configured yet</h1>
        <p className="ff-sub">
          Add FALL_FEST_HOST_CODE in the project settings, then refresh this page. The floor links stay locked until
          then.
        </p>
      </main>
    );
  }

  const unlocked = Boolean(code && dashboard);

  return (
    <main className="ff-sheet">
      {error ? (
        <p className="ff-error" role="alert">
          {error}
        </p>
      ) : null}
      {!hydrated || (code && !dashboard && !error) ? (
        <>
          <p className="ff-kicker">Host&apos;s copy</p>
          <p className="ff-sub">Checking the booth…</p>
        </>
      ) : null}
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
      <p className="ff-kicker">Host&apos;s copy</p>
      <h1 className="ff-title">Enter the host code</h1>
      <p className="ff-sub">It stays in this tab. The booth links open after the code checks out.</p>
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
          Host code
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
        <button className="ff-press" type="submit" disabled={pending}>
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
      <header className="ff-mast">
        <InvitationPumpkin />
        <div className="ff-mast-copy">
          <p className="ff-kicker">Host&apos;s copy</p>
          <h1 className="ff-title">Run the party</h1>
        </div>
      </header>
      <hr className="ff-rule ff-rule-heavy" />
      <section className="ff-share">
        <h2>{dashboard.playerHub.label}</h2>
        <p>{dashboard.playerHub.note}</p>
        <p className="ff-url">{shareUrl}</p>
        <div className="ff-actions">
          <button
            className="ff-press"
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
      </section>
      <h2 className="ff-section">Host links</h2>
      <ol className="ff-program">
        {booths.map((game) => (
          <ProgramEntry
            key={game.href}
            href={game.href}
            title={game.title}
            description={game.note}
            action={game.action}
            detail={game.codeNote}
          />
        ))}
      </ol>
      {escape ? (
        <p className="ff-side-link">
          <a href={escape.href}>{escape.title}</a>
          <span>{escape.note}</span>
        </p>
      ) : null}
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
              End the party for everyone?
            </p>
            <div className="ff-close-choices">
              <button className="ff-press ff-close-yes" type="button" onClick={onLock}>
                End the party (closes every game)
              </button>
              <button className="ff-quiet" type="button" onClick={() => setClosing(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button className="ff-quiet ff-close-btn" type="button" onClick={() => setClosing(true)}>
            End the party (closes every game)
          </button>
        )}
      </div>
    </>
  );
}
