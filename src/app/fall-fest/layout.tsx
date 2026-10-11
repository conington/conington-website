import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Suspense } from "react";

import { Decorations } from "./decorations";
import "./fest.css";

const display = Fraunces({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-fest-display",
  display: "swap",
});

const body = Outfit({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  variable: "--font-fest-body",
  display: "swap",
});

// Unlisted team page. Lives outside the `(site)` route group on purpose,
// so it does not pick up the public header, nav, or footer, and nothing
// in the site links here. There is no sitemap in this app; keep this route
// out of any future one. The host code stays on the server.

export const metadata: Metadata = {
  title: "Fall Fest",
  description: "An unlisted welcome page for the Automation & Innovation fall party.",
  robots: { index: false, follow: false },
};

export default function FallFestLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`ff-root ${display.variable} ${body.variable}`}>
      <Decorations />
      <Suspense fallback={<p className="ff-shell">Lighting the lanterns…</p>}>{children}</Suspense>
    </div>
  );
}
