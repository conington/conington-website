import type { Metadata } from "next";

import { PlayerApp } from "./player-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Winter Games",
  robots: { index: false, follow: false },
};

export default function WinterGamesPage() {
  return (
    <main className="wg-shell">
      <h1 className="wg-titlecard">Winter Games</h1>
      <PlayerApp />
    </main>
  );
}
