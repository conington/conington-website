import type { Metadata } from "next";
import { Kalam, Literata } from "next/font/google";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./doodles.css";

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. Players join with a display name. The host code
// stays on the server.
//
// Kalam is the pen on the tape and the tool labels. Literata is the note
// written beside the drawing. This pair belongs to the night desk only.

const hand = Kalam({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-md-hand",
  display: "swap",
});

const text = Literata({
  subsets: ["latin"],
  variable: "--font-md-text",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Monster Doodles",
  description: "An unlisted live drawing game on a sketchbook at the night desk.",
  robots: { index: false, follow: false },
};

export default function MonsterDoodlesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${hand.variable} ${text.variable} md-root`}>
      <Decorations />
      <div className="md-content">
        <Suspense fallback={<p className="md-shell">Sharpening a pencil…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
