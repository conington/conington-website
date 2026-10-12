import type { Metadata } from "next";

import { NamePlate } from "./name-plate";
import { PressMark } from "./press";
import { ProgramEntry } from "./program-entry";

export const metadata: Metadata = {
  title: "Fall Fest",
  description: "A printed harvest program for Automation & Innovation.",
  robots: { index: false, follow: false },
};

export default function FallFestPage() {
  return (
    <main className="ff-sheet">
      <PressMark />
      <header className="ff-mast">
        <p className="ff-kicker">Fall Fest · Harvest program</p>
        <h1 className="ff-title">Welcome Automation & Innovation Team</h1>
        <p className="ff-sub">Four attractions on one sheet, and a little bit of spooky.</p>
      </header>
      <hr className="ff-rule ff-rule-heavy" />
      <NamePlate />
      <h2 className="ff-section">Program of events</h2>
      <ol className="ff-program">
        <ProgramEntry
          href="/bingo"
          featured
          when="All day"
          title="Spooky Bingo"
          description="Watch Webex and play all day"
          action="Play bingo"
        />
        <ProgramEntry
          href="/fall-trivia"
          title="Fall Trivia"
          description="Ten questions, live on the call"
          action="Play trivia"
        />
        <ProgramEntry
          href="/monster-doodles"
          title="Monster Doodles"
          description="Draw a ghost, then vote"
          action="Start drawing"
        />
        <ProgramEntry
          href="/haunted-server-room"
          title="Haunted Server Room"
          description="A self-paced escape"
          action="Enter the room"
        />
      </ol>
      <p className="ff-colo">Set in wood type for the harvest. One sheet for the team.</p>
    </main>
  );
}
