import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/winter-trivia/store";
import { NotReady } from "./not-ready";
import { PlayerApp } from "./player-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Holiday Trivia",
  description: "Join the unlisted live holiday trivia game.",
  robots: { index: false, follow: false },
};

export default async function HolidayTriviaPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <PlayerApp />;
}
