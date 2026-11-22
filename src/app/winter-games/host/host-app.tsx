"use client";

import Link from "next/link";

import { BoardHostApp } from "../board/host-app";
import { DoodlesFrame } from "../doodles/frame";
import { HostApp as DoodlesHost } from "../doodles/host-app";
import { NowPlayingBar } from "../now-playing";
import { TriviaFrame } from "../trivia/frame";
import { HostApp as TriviaHost } from "../trivia/host-app";
import { usePlay } from "../use-play";

/** Shaun's one host page: switch the game players see, and run it right here. */
export function WinterHostApp() {
  const playState = usePlay();
  const active = playState.play?.active ?? null;

  return (
    <div className="wg-hostpage">
      <div className="wg-shell wg-hostpage-top">
        <NowPlayingBar size="big" {...playState} />
      </div>
      {active === "board" ? <BoardHostApp key="board" /> : null}
      {active === "trivia" ? (
        <TriviaFrame key="trivia">
          <TriviaHost />
        </TriviaFrame>
      ) : null}
      {active === "doodles" ? (
        <DoodlesFrame key="doodles">
          <DoodlesHost />
        </DoodlesFrame>
      ) : null}
      {active === "waiting" ? (
        <main className="wg-shell">
          <section className="wg-card wg-hostpage-wait">
            <h2>Waiting room is on</h2>
            <p>
              Players open <strong>/winter-games/play</strong> in their browser and type their name. Pick a game above
              when everyone is in. Their screens switch by themselves.
            </p>
            <p className="wg-hostpage-links">
              Bingo runs on its own: send players <strong>/winter-games/bingo</strong> and call from the{" "}
              <Link href="/winter-games/bingo/caller">Bingo caller page</Link>.
            </p>
          </section>
        </main>
      ) : null}
    </div>
  );
}
