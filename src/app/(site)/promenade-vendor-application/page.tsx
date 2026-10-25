import type { Metadata } from "next";
import Image from "next/image";

import { PromenadeApplicationForm } from "@/components/PromenadeApplicationForm";
import { PROMENADE_AGREEMENT_URL } from "@/lib/promenade-fields";
import {
  promenadeApplicationsOpen,
  promenadeFormPreviewRequested,
} from "@/lib/promenade-application";

// Unlisted draft. Not in the header, footer, or sitemap.
export const metadata: Metadata = {
  title: "Promenade Vendor Application | CONington",
  description:
    "Apply for an outdoor Promenade vendor spot at CONington 2027. This is an application, not a purchase.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const agreementClassName =
  "text-pink underline decoration-pink decoration-2 underline-offset-2 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink";

export default async function PromenadeVendorApplicationPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  const preview = Array.isArray(query.preview) ? query.preview[0] : query.preview;
  const accepting = promenadeApplicationsOpen();
  const showForm = accepting || promenadeFormPreviewRequested(preview);

  return (
    <article className="flex-1 bg-ink text-paper">
      <div className="mx-auto w-full max-w-3xl px-5 py-10 md:px-12 md:py-16">
        <Image
          src="/logo-v2.png"
          alt="CONington dragon knight mascot"
          width={1000}
          height={1000}
          priority
          sizes="176px"
          className="h-auto w-36 md:w-44"
        />
        <p className="font-mono mt-6 text-[10px] uppercase tracking-[0.3em] text-pink">
          CONington 2027 · Outdoor Promenade
        </p>
        <h1 className="font-display text-misprint mt-3 text-4xl leading-[0.95] tracking-tight text-balance uppercase sm:text-5xl md:text-6xl">
          Promenade Vendor Application
        </h1>
        <div className="mt-5 h-1 w-16 bg-pink" aria-hidden="true" />

        <div className="mt-8 flex flex-col gap-4 text-base leading-7 text-paper">
          <p>
            This is an application for an outdoor Promenade vendor spot. It is not a
            purchase, and it does not hold a space. The CONington team will review and
            send an email with next steps.
          </p>
          <p>
            CONington 2027 is October 8–10, 2027, in Covington, Kentucky. The Promenade
            is outdoors. Bring your own tent, tables, and weights, at least 40 lbs per
            tent leg. No stakes in the pavement.
          </p>
          <p>
            One spot is <strong className="font-display tracking-wide text-pink">$180</strong>{" "}
            and includes 2 vendor badges. Two spots are{" "}
            <strong className="font-display tracking-wide text-pink">$360</strong>: two
            10x10 spots side by side, with 4 vendor badges.
          </p>
          <p>Extra vendor badges can be purchased after your application is approved.</p>
          <p>
            Before you apply, read the{" "}
            <a href={PROMENADE_AGREEMENT_URL} className={agreementClassName}>
              Promenade vendor agreement
            </a>
            .
          </p>
        </div>

        {!showForm && (
          <p
            role="status"
            className="mt-8 border-2 border-pink bg-paper px-4 py-3 text-base leading-7 text-ink"
          >
            Applications aren&apos;t open yet. Check back soon.
          </p>
        )}

        {showForm && <PromenadeApplicationForm accepting={accepting} />}
      </div>
    </article>
  );
}
