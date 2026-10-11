import type { Metadata } from "next";
import { Caveat } from "next/font/google";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./doodles.css";

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. Players join with a display name. The host code
// stays on the server.
//
// Caveat is a handwritten display face for this game only. Body copy stays
// on the site sans so instructions stay easy to read.

const doodleHand = Caveat({
  variable: "--font-md-hand",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Monster Doodles",
  description: "An unlisted live Halloween drawing game.",
  robots: { index: false, follow: false },
};

export default function MonsterDoodlesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${doodleHand.variable} md-root`}>
      <Decorations />
      <div className="md-content">
        <Suspense fallback={<p className="md-shell">Warming up the crayons…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
