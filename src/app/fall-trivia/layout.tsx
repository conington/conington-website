import type { Metadata } from "next";
import { Alfa_Slab_One, Source_Sans_3 } from "next/font/google";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./trivia.css";

const display = Alfa_Slab_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-ft-display",
  display: "swap",
});

const text = Source_Sans_3({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ft-text",
  display: "swap",
});

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. Players join with a display name. The host code
// stays on the server.

export const metadata: Metadata = {
  title: "Fall Trivia",
  description: "An unlisted live fall trivia broadcast.",
  robots: { index: false, follow: false },
};

export default function FallTriviaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`ft-root ${display.variable} ${text.variable}`}>
      <Decorations />
      <div className="ft-content">
        <Suspense fallback={<p className="ft-standby">Stand by…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
