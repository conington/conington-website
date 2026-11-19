import type { Metadata } from "next";

import { BingoApp } from "../bingo-app";

export const metadata: Metadata = {
  title: "Winter workday bingo",
  robots: { index: false, follow: false },
};

export default function WinterBingoPage() {
  return (
    <main className="wg-shell">
      <BingoApp />
    </main>
  );
}
