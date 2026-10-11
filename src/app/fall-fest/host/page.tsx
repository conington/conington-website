import type { Metadata } from "next";
import { connection } from "next/server";

import { hostCodeConfigured } from "@/lib/fall-fest/host-code";
import { HostApp } from "../host-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Fall Fest Host",
  description: "Host links for the unlisted Automation & Innovation fall party.",
  robots: { index: false, follow: false },
};

export default async function FallFestHostPage() {
  await connection();
  return <HostApp hostCodeConfigured={hostCodeConfigured()} />;
}
