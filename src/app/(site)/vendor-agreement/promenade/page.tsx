import type { Metadata } from "next";
import { VendorAgreementDocument } from "@/components/vendor-agreement/document";
import { agreementAMarkdown } from "@/components/vendor-agreement/text/agreements";

// Unlisted. Not in the header, footer, or sitemap.
export const metadata: Metadata = {
  title: "Promenade Vendor Agreement | CONington",
  description: "CONington 2027 Promenade Vendor Agreement and General Terms.",
  robots: { index: false },
};

export default function PromenadeVendorAgreementPage() {
  return (
    <VendorAgreementDocument
      title="Promenade Vendor Agreement"
      agreementMarkdown={agreementAMarkdown}
    />
  );
}
