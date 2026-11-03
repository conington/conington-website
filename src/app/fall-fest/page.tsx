import type { Metadata } from "next";

import { InvitationPumpkin } from "./decorations";
import { NamePlate } from "./name-plate";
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
        <InvitationPumpkin />
        <div className="ff-mast-copy">
          <h1 className="ff-title">
            Welcome, <span className="ff-title-keep">Automation &amp;</span> Innovation Team
          </h1>
          <p className="ff-sub">
            Trivia, Monster Doodles, and the Haunted Server Room are played together live at our virtual party.
          </p>
        </div>
      </header>
      <hr className="ff-rule ff-rule-heavy" />
      <NamePlate />
      <h2 className="ff-section">Tonight&apos;s haunts</h2>
      <ol className="ff-program">
        <ProgramEntry
          href="/fall-trivia"
          when="The crypt"
          title="Fall Trivia"
          description="Ten spooky questions, live on the call"
          action="Play trivia"
        />
        <ProgramEntry
          href="/monster-doodles"
          when="The attic"
          title="Monster Doodles"
          description="Draw a ghost, then vote"
          action="Start drawing"
        />
        <ProgramEntry
          href="/haunted-server-room"
          when="The basement"
          title="Haunted Server Room"
          description="Escape together, live on the call"
          action="Enter the room"
        />
      </ol>
    </main>
  );
}
