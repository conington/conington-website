"use client";

import Link from "next/link";

import { BoardHostApp } from "../board/host-app";
import { CopyLink } from "../copy-link";
import { DoodlesFrame } from "../doodles/frame";
import { HostApp as DoodlesHost } from "../doodles/host-app";
import { NowPlayingBar } from "../now-playing";
import { TriviaFrame } from "../trivia/frame";
import { HostApp as TriviaHost } from "../trivia/host-app";
import { sleighKartLobbyEmptyLine } from "@/lib/winter-play/play";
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
              Send players this one address. They open it in their browser and type their name. Pick a game above when
              everyone is in. Their screens switch by themselves.
            </p>
            <CopyLink label="Player address" path="/winter-games/play" />
            <div className="wb-lobby">
              <p className="wb-lobby-title">Racers, grab your sleighs!</p>
              <p className="wb-lobby-line">{sleighKartLobbyEmptyLine(active)}</p>
            </div>
            <p>Bingo runs on its own. Send players the Bingo address, then call from the caller page.</p>
            <CopyLink label="Bingo address" path="/winter-games/bingo" />
            <p className="wg-hostpage-links">
              <Link href="/winter-games/bingo/caller">Open the Bingo caller page</Link>
            </p>
          </section>
        </main>
      ) : null}
    </div>
  );
}
