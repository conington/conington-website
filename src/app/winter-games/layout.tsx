import type { Metadata } from "next";
import { Suspense } from "react";

import { Accents, BottomStrand, Decorations } from "./decorations";
import "./winter.css";

export const metadata: Metadata = {
  title: "Winter team games",
  description: "An unlisted winter game for a work team.",
  robots: { index: false, follow: false },
};

export default function WinterGamesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wg-root">
      <div className="wg-stage">
        <Decorations />
        <Suspense fallback={<p className="wg-shell">Loading…</p>}>{children}</Suspense>
        <Accents />
        <BottomStrand />
      </div>
    </div>
  );
}
