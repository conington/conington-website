import type { Metadata } from "next";

import { NamePlate } from "./name-plate";
import { Imprint } from "./press";
import { ProgramEntry } from "./program-entry";

export const metadata: Metadata = {
  title: "Fall Fest",
  description: "A printed harvest program for Automation & Innovation.",
  robots: { index: false, follow: false },
};

export default function FallFestPage() {
  return (
    <main className="ff-sheet">
      <header className="ff-mast">
        <h1 className="ff-title">Welcome Automation & Innovation Team</h1>
        <p className="ff-sub">
          Bingo runs all day. Trivia, Monster Doodles, and the Haunted Server Room are played together live at our
          virtual party.
        </p>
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
          when="At the party"
          title="Fall Trivia"
          description="Ten questions, live on the call"
          action="Play trivia"
        />
        <ProgramEntry
          href="/monster-doodles"
          when="At the party"
          title="Monster Doodles"
          description="Draw a ghost, then vote"
          action="Start drawing"
        />
        <ProgramEntry
          href="/haunted-server-room"
          when="At the party"
          title="Haunted Server Room"
          description="Escape room, live at the party"
          action="Enter the room"
        />
      </ol>
      <Imprint />
    </main>
  );
}
