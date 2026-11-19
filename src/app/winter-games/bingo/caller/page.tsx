import type { Metadata } from "next";

import { CallerApp } from "../../caller-app";

export const metadata: Metadata = {
  title: "Winter bingo caller",
  robots: { index: false, follow: false },
};

export default function WinterBingoCallerPage() {
  return (
    <main className="wg-shell">
      <CallerApp />
    </main>
  );
}
