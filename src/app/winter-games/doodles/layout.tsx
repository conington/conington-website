import type { Metadata } from "next";
import { Kalam } from "next/font/google";
import { Suspense } from "react";

import "./doodles.css";

// Unlisted. Nothing on the site links here, and every page is noindex.
// Kalam is the hand-written label font for the drawing pages.

const hand = Kalam({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-wd-hand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Holiday Doodles",
  description: "An unlisted live holiday drawing game.",
  robots: { index: false, follow: false },
};

export default function HolidayDoodlesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${hand.variable} wd-root`}>
      <div className="wd-content">
        <Suspense fallback={<p className="wd-shell">Getting the paper ready…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
