import type { Metadata } from "next";
import { VendorAgreementDocument } from "@/components/vendor-agreement/document";
import { agreementCMarkdown } from "@/components/vendor-agreement/text/agreements";

// Unlisted. Not in the header, footer, or sitemap.
export const metadata: Metadata = {
  title: "Free Vendor Agreement | CONington",
  description: "CONington 2027 Free Vendor Agreement and General Terms.",
  robots: { index: false },
};

export default function FreeVendorAgreementPage() {
  return (
    <VendorAgreementDocument
      title="Free Vendor Agreement"
      agreementMarkdown={agreementCMarkdown}
    />
  );
}
