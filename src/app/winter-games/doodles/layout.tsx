import type { Metadata } from "next";

import { DoodlesFrame } from "./frame";

// Unlisted. Nothing on the site links here, and every page is noindex.

export const metadata: Metadata = {
  title: "Holiday Doodles",
  description: "An unlisted live holiday drawing game.",
  robots: { index: false, follow: false },
};

export default function HolidayDoodlesLayout({ children }: { children: React.ReactNode }) {
  return <DoodlesFrame>{children}</DoodlesFrame>;
}
