import { Suspense } from "react";

import "./trivia.css";

/** The Holiday Trivia wrapper. Used by its own layout and by the one player link. */
export function TriviaFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="wt-root">
      <div className="wt-content">
        <Suspense fallback={<p className="wt-standby">Loading…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
