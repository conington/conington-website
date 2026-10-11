import type { Metadata } from "next";
import { connection } from "next/server";

import { hostCodeConfigured } from "@/lib/monster-doodles/host-code";
import { backendKind } from "@/lib/monster-doodles/store";
import { HostApp } from "../host-app";
import { NotReady } from "../not-ready";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Monster Doodles Host",
  description: "Host controls for the unlisted Halloween drawing game.",
  robots: { index: false, follow: false },
};

export default async function MonsterDoodlesHostPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <HostApp hostCodeConfigured={hostCodeConfigured()} />;
}
