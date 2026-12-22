import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";

import { PromenadeApplicationForm } from "@/components/PromenadeApplicationForm";
import { PROMENADE_AGREEMENT_URL } from "@/lib/promenade-fields";
import { promenadeApplicationsOpen } from "@/lib/promenade-application";
import { promenadeLaunched } from "@/lib/vendor-launch";

// Not in the header or footer. Linked from the home page vendor card and
// open to search engines from Jan 1, 2027 (see lib/vendor-launch).
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const launched = promenadeLaunched();
  return {
    title: "Promenade Vendor Application | CONington",
    description:
      "Apply for a vendor spot on the outdoor Sixth Street Promenade in MainStrasse Village at CONington 2027. This is an application, not a purchase.",
    robots: launched ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

const agreementClassName =
  "text-pink underline decoration-pink decoration-2 underline-offset-2 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink";

const headingClassName =
  "font-display text-2xl tracking-wide text-pink uppercase md:text-3xl";

export default function PromenadeVendorApplicationPage() {
  const accepting = promenadeApplicationsOpen();
  const launched = promenadeLaunched();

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
            Thank you for applying to be a vendor on the{" "}
            <strong className="font-bold">outside Promenade</strong> at CONington 2027!
            We&apos;re so excited you want to be part of the weekend, and we can&apos;t
            wait to see what you bring. Just so you know, this is an application, not a
            purchase, and it doesn&apos;t hold a space yet. The CONington team will review
            and send an email with next steps.
          </p>
          {!launched && (
            <p>
              <strong className="font-bold">Applications open January 1, 2027.</strong>
            </p>
          )}
        </div>

        <section aria-labelledby="promenade-where" className="mt-10">
          <h2 id="promenade-where" className={headingClassName}>
            Where you&apos;ll set up
          </h2>
          <div className="mt-4 flex flex-col gap-4 text-base leading-7 text-paper">
            <p>
              We set up on the{" "}
              <strong className="font-bold">
                Sixth Street Promenade in MainStrasse Village
              </strong>
              , Covington, Kentucky. It&apos;s outdoors, free, and open to the public, so
              you get people out on the street plus our badge holders.
            </p>
            <p>
              Covington has been shopping on Sixth Street since the city built the Westside
              Market there in 1861. Butchers and farmers filled the stalls, and the
              neighborhood came to buy from them. In 1979, that same stretch was dedicated
              as MainStrasse Village. We&apos;re bringing a tabletop gaming convention to its
              front door.
            </p>
          </div>
        </section>

        <section aria-labelledby="promenade-spot" className="mt-10">
          <h2 id="promenade-spot" className={headingClassName}>
            What you get
          </h2>
          <div className="mt-4 flex flex-col gap-4 text-base leading-7 text-paper">
            <p>
              One 10x10 spot is{" "}
              <strong className="font-display tracking-wide text-pink">$180</strong> and
              includes 2 vendor badges. CONington 2027 is October 8 to 10, 2027.
            </p>
            <p>
              Need more room? Two spots are{" "}
              <strong className="font-display tracking-wide text-pink">$360</strong>: two
              10x10 spots side by side, with 4 vendor badges.
            </p>
            <p>
              Bring your own tent, tables, and weights, at least 40 lbs per tent leg. No
              stakes in the pavement.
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
        </section>

        {!accepting && (
          <p
            role="status"
            className="mt-8 border-2 border-pink bg-paper px-4 py-3 text-base leading-7 text-ink"
          >
            {launched
              ? "Applications aren't open yet. Check back soon."
              : "Applications aren't open yet. They open January 1, 2027."}
          </p>
        )}

        {accepting && <PromenadeApplicationForm accepting={accepting} />}
      </div>
    </article>
  );
}
