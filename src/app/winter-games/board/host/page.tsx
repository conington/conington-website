import type { Metadata } from "next";

import { BoardHostApp } from "../host-app";
import "../board.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Race to the North Pole host",
  description: "The shared board for the unlisted Christmas board game.",
  robots: { index: false, follow: false },
};

export default function BoardHostPage() {
  return <BoardHostApp />;
}
