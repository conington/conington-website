"use client";

import Link from "next/link";
import { useState } from "react";

import { PLAY_GAMES, PLAY_LABELS, sleighKartBarShouldGlow, type PlayGame } from "@/lib/winter-play/play";
import { usePlay } from "./use-play";

/**
 * The host's game switcher. Players on /winter-games/play follow it within
 * about 2 seconds. `size="big"` is the bar on /winter-games/host; the small one
 * sits on top of each game's own host page.
 */
export function NowPlaying({ size = "small" }: { size?: "big" | "small" }) {
  return <NowPlayingBar size={size} {...usePlay()} />;
}

export function NowPlayingBar({
  size,
  play,
  error,
  setError,
  switchTo,
}: ReturnType<typeof usePlay> & { size: "big" | "small" }) {
  const [pending, setPending] = useState<PlayGame | null>(null);
  const active = play?.active ?? null;

  return (
    <nav className={`wg-nowplaying wg-nowplaying-${size}`} aria-label="Now playing">
      <p className="wg-nowplaying-label">
        Now playing{active ? `: ${PLAY_LABELS[active]}` : ""}
        {size === "small" ? (
          <Link className="wg-nowplaying-more" href="/winter-games/host">
            Open the host page
          </Link>
        ) : null}
      </p>
      <div className="wg-nowplaying-btns">
        {PLAY_GAMES.map((game) => {
          const on = active === game;
          return (
            <button
              key={game}
              type="button"
              className={`wg-nowplaying-btn${on ? " is-on" : ""}${game === "board" && sleighKartBarShouldGlow(active) ? " is-glow" : ""}`}
              aria-pressed={on}
              disabled={play == null || pending != null}
              onClick={() => {
                if (on) return;
                setPending(game);
                setError(null);
                switchTo(game)
                  .catch((err: unknown) => setError(err instanceof Error ? err.message : "That didn't switch."))
                  .finally(() => setPending(null));
              }}
            >
              {pending === game ? "Switching…" : PLAY_LABELS[game]}
            </button>
          );
        })}
      </div>
      {error ? (
        <p className="wg-nowplaying-error" role="alert">
          {error}
        </p>
      ) : null}
    </nav>
  );
}
