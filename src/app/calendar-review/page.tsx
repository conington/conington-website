import type { Metadata } from "next";
import { CalendarReview } from "@/components/CalendarReview";

export const metadata: Metadata = {
  title: "Review a game | CONington",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Opened only from the private link in a submission email. The secret sits
// after the # in the address, so this page itself holds nothing.
export default function CalendarReviewPage() {
  return (
    <main className="min-h-screen bg-ink px-4 py-8 text-paper sm:px-6">
      <div className="mx-auto max-w-2xl">
        <CalendarReview />
      </div>
    </main>
  );
}
