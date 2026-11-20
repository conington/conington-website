import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";

import { PUBLIC_JOIN_ADDRESS } from "@/lib/winter-games/constants";
import { winterJoinAddress } from "@/lib/winter-games/join-address";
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
  const headerList = await headers();
  const joinUrl = winterJoinAddress({
    vercelEnv: process.env.VERCEL_ENV,
    branchUrl: process.env.VERCEL_BRANCH_URL,
    host: headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "",
  });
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
      <HostApp testUrl={joinUrl === PUBLIC_JOIN_ADDRESS ? null : joinUrl} />
    </main>
  );
}
