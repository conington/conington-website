import type { Metadata } from "next";
import { connection } from "next/server";

import { backendKind } from "@/lib/winter-doodles/store";
import { HostApp } from "../host-app";
import { NotReady } from "../not-ready";
import { NowPlaying } from "../../now-playing";
import { WinterHostGate } from "../../host-code";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Holiday Doodles host",
  description: "Host controls for the unlisted drawing game.",
  robots: { index: false, follow: false },
};

export default async function HolidayDoodlesHostPage() {
  await connection();
  if (backendKind() === "unconfigured") return <NotReady />;
  return (
    <WinterHostGate>
      <div className="wg-shell wg-nowplaying-wrap">
        <NowPlaying />
      </div>
      <HostApp />
    </WinterHostGate>
  );
}
