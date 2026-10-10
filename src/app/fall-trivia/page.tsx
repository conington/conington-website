import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/fall-trivia/store";
import { NotReady } from "./not-ready";
import { PlayerApp } from "./player-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Fall Trivia",
  description: "Join the unlisted live fall trivia game.",
  robots: { index: false, follow: false },
};

export default async function FallTriviaPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <PlayerApp />;
}
