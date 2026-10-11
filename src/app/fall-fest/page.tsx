import type { Metadata } from "next";
import Link from "next/link";

import { DoodleMoon, TriviaPumpkin } from "./decorations";

export const metadata: Metadata = {
  title: "Fall Fest",
  description: "Games, goodies, and a little bit of spooky for Automation & Innovation.",
  robots: { index: false, follow: false },
};

export default function FallFestPage() {
  return (
    <main className="ff-shell">
      <p className="ff-kicker">Fall Fest</p>
      <h1 className="ff-title">Welcome, Automation & Innovation!</h1>
      <p className="ff-sub">Our Fall Fest: games, goodies, and a little bit of spooky.</p>
      <div className="ff-games">
        <Link className="ff-teaser ff-teaser-bingo" href="/bingo">
          <p className="ff-stub">Admit one</p>
          <h2>Spooky Bingo</h2>
          <p>Play all day: watch Webex for clues</p>
        </Link>
        <Link className="ff-teaser ff-teaser-trivia" href="/fall-trivia">
          <TriviaPumpkin />
          <h2>Fall Trivia</h2>
          <p>10 questions, live on the call</p>
        </Link>
        <Link className="ff-teaser ff-teaser-doodles" href="/monster-doodles">
          <DoodleMoon />
          <h2>Monster Doodles</h2>
          <p>Draw a ghost on holiday, then vote</p>
        </Link>
      </div>
    </main>
  );
}
