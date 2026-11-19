import type { Metadata } from "next";
import { connection } from "next/server";

import { hostCodeConfigured } from "@/lib/winter-games/host-code";
import { backendKind } from "@/lib/winter-games/store";
import { HostApp } from "../host-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Winter games host",
  robots: { index: false, follow: false },
};

export default async function WinterHostPage() {
  await connection();
  if (backendKind() === "unconfigured") {
    return (
      <main className="wg-shell wg-host">
        <h1 className="wg-titlecard">Winter team games</h1>
        <section className="wg-card">
          <h1>The game is not set up yet</h1>
          <p>The scoreboard needs the same Redis settings as the other live games.</p>
        </section>
      </main>
    );
  }
  return (
    <main className="wg-shell wg-host">
      <h1 className="wg-titlecard">Winter team games</h1>
      <HostApp hostCodeConfigured={hostCodeConfigured()} />
    </main>
  );
}
