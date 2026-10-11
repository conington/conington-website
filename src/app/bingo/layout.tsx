import type { Metadata } from "next";
import { Limelight, Nunito } from "next/font/google";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./bingo.css";

const display = Limelight({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bingo-display",
  display: "swap",
});

const body = Nunito({
  weight: ["500", "700", "800"],
  subsets: ["latin"],
  variable: "--font-bingo-body",
  display: "swap",
});

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. Players join with a display name. The host code
// stays on the server.

export const metadata: Metadata = {
  title: "Spooky Bingo",
  description: "An unlisted all-day Halloween bingo card.",
  robots: { index: false, follow: false },
};

export default function BingoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`bb-root ${display.variable} ${body.variable}`}>
      <Decorations />
      <div className="bb-content">
        <Suspense fallback={<p className="bb-shell">Opening the fair…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
