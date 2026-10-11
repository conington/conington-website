import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/bingo/store";
import { NotReady } from "./not-ready";
import { PlayerApp } from "./player-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Spooky Bingo",
  description: "Mark your unlisted Halloween bingo card.",
  robots: { index: false, follow: false },
};

export default async function BingoPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <PlayerApp />;
}
