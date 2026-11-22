"use client";

import { useState } from "react";

import { readWinterName, useWinterName, writeWinterName } from "@/lib/winter-games/player-name";
import { BoardPlayerApp } from "../board/player-app";
import { DoodlesFrame } from "../doodles/frame";
import { PlayerApp as DoodlesPlayer } from "../doodles/player-app";
import { TriviaFrame } from "../trivia/frame";
import { PlayerApp as TriviaPlayer } from "../trivia/player-app";
import { usePlay } from "../use-play";

/**
 * The one link players get. It shows whichever game the host switched on, and
 * swaps live. The name typed in the waiting room is used to join every game.
 */
export function PlayApp() {
  const { play, error } = usePlay();

  if (!play) {
    return (
      <main className="wg-shell wg-wait">
        <p className="wg-wait-note">{error ?? "Getting the games ready…"}</p>
      </main>
    );
  }

  switch (play.active) {
    case "board":
      return <BoardPlayerApp key="board" autoJoin />;
    case "trivia":
      return (
        <TriviaFrame key="trivia">
          <TriviaPlayer autoJoin embedded />
        </TriviaFrame>
      );
    case "doodles":
      return (
        <DoodlesFrame key="doodles">
          <DoodlesPlayer autoJoin embedded />
        </DoodlesFrame>
      );
    default:
      return <WaitingRoom first={play.revision === 0} />;
  }
}

function WaitingRoom({ first }: { first: boolean }) {
  const saved = useWinterName();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;
  const clean = value.trim();
  const isSaved = Boolean(saved) && clean === saved;

  function save() {
    if (!clean) return;
    writeWinterName(clean);
    setDraft(null);
  }

  return (
    <main className="wg-shell wg-wait">
      <section className="wg-card wg-wait-card" aria-live="polite">
        <h1 className="wg-wait-title">Hang tight!</h1>
        <p className="wg-wait-lede">{first ? "The first game starts soon." : "The next game starts soon."}</p>
        <form
          className="wg-wait-form"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <label className="wg-field" htmlFor="wg-play-name">
            Your name
            <input
              id="wg-play-name"
              value={value}
              maxLength={20}
              autoComplete="nickname"
              placeholder="Type your name"
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => {
                if (clean && clean !== readWinterName()) save();
              }}
            />
          </label>
          <button className={`wg-btn wg-btn-big${isSaved ? " ice" : ""}`} type="submit" disabled={!clean || isSaved}>
            {isSaved ? "Saved" : "Save my name"}
          </button>
        </form>
        <p className="wg-wait-status">
          {isSaved
            ? `You will join every game as ${saved}. Keep this page open. The game shows up here by itself.`
            : "Type your name once. You will join every game with it. Keep this page open."}
        </p>
      </section>
    </main>
  );
}
