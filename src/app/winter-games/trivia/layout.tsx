import type { Metadata } from "next";

import { TriviaFrame } from "./frame";

// Unlisted. Nothing on the site links here, and every page is noindex.
// Players join with a display name. The host desk is open to anyone with the link.

export const metadata: Metadata = {
  title: "Holiday Trivia",
  description: "An unlisted live holiday trivia game.",
  robots: { index: false, follow: false },
};

export default function HolidayTriviaLayout({ children }: { children: React.ReactNode }) {
  return <TriviaFrame>{children}</TriviaFrame>;
}
