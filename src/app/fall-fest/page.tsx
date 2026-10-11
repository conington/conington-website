import type { Metadata } from "next";

import { Booth } from "./game-card";
import { NamePlate } from "./name-plate";

export const metadata: Metadata = {
  title: "Fall Fest",
  description: "Games, goodies, and a little bit of spooky for Automation & Innovation.",
  robots: { index: false, follow: false },
};

export default function FallFestPage() {
  return (
    <main className="ff-shell">
      <p className="ff-kicker">Fall Fest</p>
      <h1 className="ff-title">Welcome Automation & Innovation Team</h1>
      <p className="ff-sub">Our Fall Fest: games, goodies, and a little bit of spooky.</p>
      <NamePlate />
      <div className="ff-midway">
        <Booth
          href="/bingo"
          tone="bingo"
          featured
          title="Spooky Bingo"
          description="Watch Webex and play all day"
          action="Play bingo"
        />
        <Booth
          href="/fall-trivia"
          tone="trivia"
          title="Fall Trivia"
          description="Ten questions, live on the call"
          action="Play trivia"
        />
        <Booth
          href="/monster-doodles"
          tone="doodles"
          title="Monster Doodles"
          description="Draw a ghost, then vote"
          action="Start drawing"
        />
        <Booth
          href="/haunted-server-room"
          tone="escape"
          title="Haunted Server Room"
          description="A self-paced escape"
          action="Enter the room"
        />
      </div>
    </main>
  );
}
