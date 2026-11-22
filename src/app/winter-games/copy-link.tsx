"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function readOrigin(): string {
  return window.location.origin;
}

/** The site origin, read after mount so the server render and first client render match. */
export function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    readOrigin,
    () => "",
  );
}

/**
 * A full address for players, built from the site the host is on, so it is
 * right on previews and on the live site. Copy link puts the https URL on the
 * clipboard; if the browser blocks that, the address text gets selected.
 */
export function CopyLink({ path, label }: { path: string; label: string }) {
  const origin = useOrigin();
  const url = origin ? `${origin}${path}` : "";
  const shown = url ? url.replace(/^https?:\/\//, "") : path;
  const textRef = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "copied" | "selected">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  function selectText() {
    const node = textRef.current;
    const selection = window.getSelection();
    if (!node || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  async function copy() {
    if (!url) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("No clipboard");
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      selectText();
      setState("selected");
    }
  }

  return (
    <div className="wg-copylink">
      <span className="wg-copylink-label">{label}</span>
      <div className="wg-copylink-row">
        <code className="wg-copylink-url" ref={textRef} title={url || path}>
          {shown}
        </code>
        <button className="wg-btn wg-copylink-btn" type="button" onClick={() => void copy()} disabled={!url}>
          {state === "copied" ? "Copied!" : "Copy link"}
        </button>
      </div>
      <p className="wg-copylink-note" role="status" aria-live="polite">
        {state === "selected" ? "Your browser blocked copying. The address is selected, so press Ctrl+C (Cmd+C on a Mac)." : ""}
      </p>
    </div>
  );
}
