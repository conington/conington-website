import type { Metadata } from "next";

import { PlayApp } from "./play-app";
import "../board/board.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Winter Games",
  description: "The one link for players. It shows whichever game is on.",
  robots: { index: false, follow: false },
};

// The only link players get. No host links on this page.
export default function PlayPage() {
  return <PlayApp />;
}
