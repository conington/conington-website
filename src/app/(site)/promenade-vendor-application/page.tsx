import type { Metadata } from "next";

import { PromenadeApplicationForm } from "@/components/PromenadeApplicationForm";
import { PROMENADE_AGREEMENT_URL } from "@/lib/promenade-fields";
import { promenadeApplicationsOpen } from "@/lib/promenade-application";

// Unlisted draft. Not in the header, footer, or sitemap.
export const metadata: Metadata = {
  title: "Promenade Vendor Application | CONington",
  description:
    "Apply for an outdoor Promenade vendor spot at CONington 2027. This is an application, not a purchase.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function PromenadeVendorApplicationPage() {
  const accepting = promenadeApplicationsOpen();

  return (
    <article className="flex-1 bg-ink text-paper">
      <div className="mx-auto w-full max-w-3xl px-5 py-10 md:px-12 md:py-16">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-pink">
          CONington 2027 · Outdoor Promenade
        </p>
        <h1 className="font-display text-misprint mt-3 text-4xl leading-[0.95] tracking-tight text-balance uppercase sm:text-5xl md:text-6xl">
          Promenade Vendor Application
        </h1>
        <div className="mt-5 h-1 w-16 bg-pink" aria-hidden="true" />

        <div className="mt-8 flex flex-col gap-4 text-base leading-7 text-paper">
          <p>
            This is an application for an outdoor Promenade vendor spot. It is not a
            purchase, and it does not hold a space. Shaun and Michael review every
            application. If we approve you, we email you a link to pay.
          </p>
          <p>
            One spot is <strong className="font-display tracking-wide text-pink">$180</strong>.
            Two spots are <strong className="font-display tracking-wide text-pink">$360</strong>.
            Two spots are two 10x10 spaces side by side and include 4 vendor badges.
          </p>
          <p>
            Before you apply, read the{" "}
            <a
              href={PROMENADE_AGREEMENT_URL}
              className="text-pink underline decoration-pink decoration-2 underline-offset-2 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
            >
              Promenade vendor agreement
            </a>
            .
          </p>
        </div>

        {!accepting && (
          <p
            role="status"
            className="mt-8 border-2 border-pink bg-paper px-4 py-3 text-base leading-7 text-ink"
          >
            <span className="font-display text-xl tracking-wide uppercase">Applications open soon.</span>{" "}
            This form is not accepting submissions yet.
          </p>
        )}

        <PromenadeApplicationForm accepting={accepting} />
      </div>
    </article>
  );
}
