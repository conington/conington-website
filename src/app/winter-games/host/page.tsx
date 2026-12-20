import type { Metadata } from "next";

import { WinterHostGate } from "../host-code";
import { WinterHostApp } from "./host-app";
import "../board/board.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Winter Games host",
  description: "Switch the game players see and run it.",
  robots: { index: false, follow: false },
};

// Locked behind the Winter Games host code. Players are never sent here.
export default function WinterHostPage() {
  return (
    <WinterHostGate>
      <WinterHostApp />
    </WinterHostGate>
  );
}
