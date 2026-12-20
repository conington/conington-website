import type { Metadata } from "next";

import { BoardHostApp } from "../host-app";
import "../board.css";
import { NowPlaying } from "../../now-playing";
import { WinterHostGate } from "../../host-code";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Sleigh Kart host",
  description: "The big screen for the unlisted Christmas sleigh race.",
  robots: { index: false, follow: false },
};

export default function BoardHostPage() {
  return (
    <WinterHostGate>
      <div className="wg-shell wg-nowplaying-wrap">
        <NowPlaying />
      </div>
      <BoardHostApp />
    </WinterHostGate>
  );
}
