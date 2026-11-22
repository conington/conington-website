import type { Metadata } from "next";
import { Suspense } from "react";

import "./trivia.css";

// Unlisted. Nothing on the site links here, and every page is noindex.
// Players join with a display name. The host desk is open to anyone with the link.

export const metadata: Metadata = {
  title: "Holiday Trivia",
  description: "An unlisted live holiday trivia game.",
  robots: { index: false, follow: false },
};

export default function HolidayTriviaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wt-root">
      <div className="wt-content">
        <Suspense fallback={<p className="wt-standby">Loading…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
