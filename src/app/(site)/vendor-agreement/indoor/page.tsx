import type { Metadata } from "next";
import { VendorAgreementDocument } from "@/components/vendor-agreement/document";
import { agreementBMarkdown } from "@/components/vendor-agreement/text/agreements";

// Unlisted. Not in the header, footer, or sitemap.
// Page title says "Indoor" because that is what the owner calls this tier.
// The agreement text itself keeps the document's "Inside Vendor" wording.
export const metadata: Metadata = {
  title: "Indoor (Inside) Vendor Agreement | CONington",
  description:
    "CONington 2027 Indoor (Inside) Vendor Agreement and General Terms.",
  robots: { index: false },
};

export default function IndoorVendorAgreementPage() {
  return (
    <VendorAgreementDocument
      title="Indoor (Inside) Vendor Agreement"
      agreementMarkdown={agreementBMarkdown}
    />
  );
}
