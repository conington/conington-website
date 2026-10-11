import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/monster-doodles/store";
import { NotReady } from "./not-ready";
import { PlayerApp } from "./player-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Monster Doodles",
  description: "Join the unlisted live Halloween drawing game.",
  robots: { index: false, follow: false },
};

export default async function MonsterDoodlesPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <PlayerApp />;
}
