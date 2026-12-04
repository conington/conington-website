import { Kalam } from "next/font/google";
import { Suspense } from "react";

import "./doodles.css";

// Kalam is the hand-written label font for the drawing pages.
const hand = Kalam({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-wd-hand",
  display: "swap",
});

/** The Holiday Doodles wrapper. Used by its own layout and by the one player link. */
export function DoodlesFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${hand.variable} wd-root`}>
      <div className="wd-content">
        <Suspense fallback={<p className="wd-shell">Getting the paper ready…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
