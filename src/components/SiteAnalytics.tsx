"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";

export function SiteAnalytics() {
  const path = usePathname() ?? "";
  // The vendor decision link holds a private token, so it is never reported.
  if (path.startsWith("/winter-games") || path.startsWith("/vendor-decision")) return null;
  return <Analytics />;
}
