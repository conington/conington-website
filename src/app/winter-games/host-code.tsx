"use client";

import { useEffect, useState } from "react";

import { WINTER_HOST_CODE_HEADER } from "@/lib/winter-host-code-header";

const STORAGE_KEY = "winter-host-code";

function readSaved(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function save(code: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Private mode: the code lasts for this page only.
  }
}

function forget(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing saved.
  }
}

/** Headers for a host action. Empty on the server or when no code is saved. */
export function winterHostHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const code = readSaved();
  return code ? { [WINTER_HOST_CODE_HEADER]: code } : {};
}

async function verify(code: string): Promise<string | null> {
  try {
    const response = await fetch("/api/winter-host", {
      method: "POST",
      cache: "no-store",
      headers: { [WINTER_HOST_CODE_HEADER]: code },
    });
    if (response.ok) return null;
    const data: unknown = await response.json().catch(() => null);
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "That didn't work. Try again.";
    return message;
  } catch {
    return "Can't reach the game. Try again.";
  }
}

type GateState = "checking" | "locked" | "open";

/**
 * Shows the host controls only after the host code checks out. The code is saved on
 * this device, so the host types it once and every Winter Games host screen opens.
 */
export function WinterHostGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>("checking");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const saved = readSaved();
    // No saved code: resolve to "" so the form shows without an error message.
    const check: Promise<string | null> = saved ? verify(saved) : Promise.resolve("");
    void check.then((problem) => {
      if (cancelled) return;
      if (problem === null) {
        setState("open");
        return;
      }
      if (saved) {
        forget();
        setError(problem);
      }
      setState("locked");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "checking") return <p className="wg-shell">Checking the host code…</p>;

  if (state === "open") {
    return (
      <>
        {children}
        <p className="wg-shell wg-hostcode-forget">
          <button
            type="button"
            className="wg-btn ghost"
            onClick={() => {
              forget();
              setCode("");
              setError(null);
              setState("locked");
            }}
          >
            Lock host controls on this device
          </button>
        </p>
      </>
    );
  }

  return (
    <main className="wg-shell">
      <section className="wg-card wg-hostcode">
        <h1>Host controls are locked</h1>
        <p>Enter the host code. This device remembers it, so you only type it once.</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const attempt = code.trim();
            if (!attempt || busy) return;
            setBusy(true);
            setError(null);
            void verify(attempt)
              .then((problem) => {
                if (problem) {
                  setError(problem);
                  return;
                }
                save(attempt);
                setState("open");
              })
              .finally(() => setBusy(false));
          }}
        >
          <label htmlFor="wg-hostcode-input">Host code</label>
          <input
            id="wg-hostcode-input"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button type="submit" className="wg-btn" disabled={busy || code.trim().length === 0}>
            {busy ? "Checking…" : "Unlock"}
          </button>
        </form>
        {error ? (
          <p className="wg-hostcode-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </main>
  );
}
