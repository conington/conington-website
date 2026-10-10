import type { Metadata } from "next";
import { connection } from "next/server";

import { hostCodeConfigured } from "@/lib/fall-trivia/host-code";
import { backendKind } from "@/lib/fall-trivia/store";
import { HostApp } from "../host-app";
import { NotReady } from "../not-ready";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Fall Trivia Host",
  description: "Host controls for the unlisted fall trivia game.",
  robots: { index: false, follow: false },
};

export default async function FallTriviaHostPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <HostApp hostCodeConfigured={hostCodeConfigured()} />;
}
