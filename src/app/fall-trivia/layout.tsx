import type { Metadata } from "next";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./trivia.css";

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. Players join with a display name. The host code
// stays on the server.

export const metadata: Metadata = {
  title: "Fall Trivia",
  description: "An unlisted live fall trivia game.",
  robots: { index: false, follow: false },
};

export default function FallTriviaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ft-root">
      <Decorations />
      <div className="ft-content">
        <Suspense fallback={<p className="ft-shell">Loading the patch…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
