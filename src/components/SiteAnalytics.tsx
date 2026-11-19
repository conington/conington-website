"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";

export function SiteAnalytics() {
  const path = usePathname() ?? "";
  if (path.startsWith("/winter-games")) return null;
  return <Analytics />;
}
