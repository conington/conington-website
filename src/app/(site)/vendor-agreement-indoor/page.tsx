import type { Metadata } from "next";
import { TornEdge } from "@/components/TornEdge";

// Unlisted -- not linked from the header nav, same pattern as
// /vendor-agreement (outdoor). Indoor spaces are invite-only.

export const metadata: Metadata = {
  title: "CONington 2027 Indoor Vendor Agreement | CONington",
  description:
    "CONington 2027 Vendor Agreement -- Indoor (Invite-Only) spaces at Leapin Lizard Lounge.",
  robots: { index: false, follow: false },
};

type Section = {
  heading: string;
  items: Array<string | { text: string; href: string; linkLabel: string }>;
};

const SECTIONS: Section[] = [
  {
    heading: "Space & Fees",
    items: [
      "Indoor vendor space is available by invitation only, located at Leapin Lizard Lounge, 726 Main St, Covington, KY 41011.",
      "Space fee is $175 for the weekend.",
      "Electrical access is not available for indoor spaces.",
      "Space size and location are assigned by CONington.",
    ],
  },
  {
    heading: "Permits & Licenses",
    items: [
      {
        text: "Vendor must obtain a City of Covington temporary occupational vendor license prior to the event and provide proof upon request. A 3-day temporary license option is available here:",
        href: "https://www.covingtonky.gov/Portals/covingtonky/Government/Departments/Finance/finance_temporarythreedayoccupationallicense_application_2013.pdf",
        linkLabel: "3-Day Temporary Occupational License Application (PDF)",
      },
      {
        text: "Vendors selling food or beverages must obtain any required Northern Kentucky Health Department permit and inspection, and food trucks must also pass a Covington Fire Department inspection. See the City's Mobile Food Vending permit info:",
        href: "https://www.covingtonky.gov/Portals/covingtonky/Government/Departments/Finance/Mobile%20Food%20Vending%20Services_Permit%20Application.pdf",
        linkLabel: "Mobile Food Vending Services Permit Application (PDF)",
      },
      "Vendor is responsible for all associated fees for these permits/licenses.",
    ],
  },
  {
    heading: "Setup & Breakdown",
    items: [
      "Friday, October 8: load-in from 8:00 AM, booths open at 10:00 AM, load-out by 7:00 PM.",
      "Saturday, October 9: load-in from 8:00 AM, booths open at 10:00 AM, load-out by 7:00 PM.",
      "Sunday, October 10: load-in from 8:00 AM, booths open at 10:00 AM, booths close and load-out begins at 5:00 PM.",
      "Vendors may not break down early without organizer approval. Vendors are responsible for their own tables and displays.",
    ],
  },
  {
    heading: "Cancellation & Refunds",
    items: [
      "Cancellation requests must be submitted in writing. Refunds are reviewed on a case-by-case basis and granted at CONington's sole discretion. No-shows are not eligible for a refund.",
    ],
  },
  {
    heading: "Insurance",
    items: [
      "Vendor must carry general liability insurance covering their booth and products, with coverage of at least $500,000, and provide proof of coverage upon request. Vendors without insurance may not be permitted to set up.",
    ],
  },
  {
    heading: "Assumption of Risk, Release & Indemnification",
    items: [
      "Vendor acknowledges that participation in CONington involves inherent risks and voluntarily assumes all such risks.",
      "Vendor releases CONington, its organizers, staff, volunteers, and venue/business partners from any and all liability for injury, loss, theft, or damage arising from vendor's participation, except where caused by CONington's own gross negligence or willful misconduct.",
      "Vendor agrees to indemnify, defend, and hold harmless CONington and its organizers, staff, and volunteers from any third-party claims, damages, fines, or legal costs arising from vendor's products, booth, staff, or conduct, including product liability, injury caused by vendor's goods, or IP/trademark infringement in items sold.",
      "Vendor is solely responsible for the safety, legality, and quality of everything they sell or display, including any required product safety compliance.",
      "Vendor is responsible for their own tax collection/remittance and any licenses or permits required to sell at the event.",
      "CONington makes no guarantee of attendance, sales, or foot traffic.",
      "CONington reserves the right to reject or remove any vendor or item, at its sole discretion, without refund.",
      "This agreement is governed by the laws of the Commonwealth of Kentucky.",
    ],
  },
  {
    heading: "Conduct",
    items: [
      "Vendors agree to follow the CONington Code of Conduct at all times.",
      "CONington reserves the right to remove any vendor for violating this agreement or the Code of Conduct, without refund.",
    ],
  },
  {
    heading: "Media",
    items: [
      "CONington may photograph or record the event, including vendor booths, for promotional use.",
    ],
  },
];

export default function VendorAgreementIndoorPage() {
  return (
    <div className="flex-1 bg-ink text-paper">
      <section className="relative overflow-hidden px-6 pt-12 pb-10 md:px-12 md:pt-14">
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute -top-16 -right-10 rotate-[10deg] text-[14rem] leading-none text-pink/10 select-none sm:text-[18rem] md:-top-20 md:-right-16"
        >
          &#9733;
        </span>
        <div className="relative mx-auto max-w-3xl">
          <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
            Vendor / Indoor &middot; Invite-Only
          </p>
          <h1 className="font-display text-misprint mt-3 text-4xl tracking-tight uppercase md:text-6xl">
            CONington 2027
            <br />
            Indoor Vendor Agreement
          </h1>
          <p className="mt-4 max-w-xl text-paper/70">
            Indoor vendor spaces at Leapin Lizard Lounge, by invitation only.
            By submitting your application and paying your space fee, you
            agree to the terms below.
          </p>
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div className="relative px-6 pb-16 md:px-12">
          <div className="mx-auto flex max-w-3xl flex-col gap-10">
            {SECTIONS.map((section) => (
              <div key={section.heading}>
                <h2 className="font-display text-2xl tracking-[0.1em] text-pink uppercase md:text-3xl">
                  {section.heading}
                </h2>
                <ul className="mt-4 flex flex-col gap-3 border-l-2 border-paper/20 pl-5">
                  {section.items.map((item, i) =>
                    typeof item === "string" ? (
                      <li key={i} className="text-paper/80">
                        {item}
                      </li>
                    ) : (
                      <li key={i} className="text-paper/80">
                        {item.text}{" "}
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-pink underline decoration-pink/50 underline-offset-2 hover:decoration-pink"
                        >
                          {item.linkLabel}
                        </a>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}

            <p className="mt-4 border-t-4 border-paper/20 pt-6 text-xs text-paper/50">
              Questions about this agreement? Contact Shaun at{" "}
              <a
                href="mailto:shaunsmith@conington.org"
                className="text-pink underline decoration-pink/50 underline-offset-2 hover:decoration-pink"
              >
                shaunsmith@conington.org
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
