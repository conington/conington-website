import type { Metadata } from "next";
import { VendorDecision } from "@/components/VendorDecision";

export const metadata: Metadata = {
  title: "Vendor application | CONington",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Opened from the Approve and Reject buttons in a vendor application email.
export default function VendorDecisionPage() {
  return (
    <main className="min-h-screen bg-ink px-5 py-10 text-paper">
      <div className="mx-auto max-w-xl">
        <VendorDecision />
      </div>
    </main>
  );
}
