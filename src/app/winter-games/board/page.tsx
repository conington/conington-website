import type { Metadata } from "next";

import { BoardPlayerApp } from "./player-app";
import "./board.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Sleigh Kart",
  description: "Join the unlisted Christmas sleigh race.",
  robots: { index: false, follow: false },
};

export default function BoardPlayerPage() {
  return <BoardPlayerApp />;
}
