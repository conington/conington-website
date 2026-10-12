import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/bingo/store";
import { hostCodeConfigured } from "@/lib/fall-fest/host-code";
import { HostApp } from "../host-app";
import { NotReady } from "../not-ready";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Spooky Bingo Host",
  description: "The caller's board for the unlisted bingo night.",
  robots: { index: false, follow: false },
};

export default async function BingoHostPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return <HostApp hostCodeConfigured={hostCodeConfigured()} />;
}
