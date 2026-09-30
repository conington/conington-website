import type { Metadata } from "next";
import { PhotoGallery } from "@/components/PhotoGallery";
import { Stamp } from "@/components/Stamp";
import { TornEdge } from "@/components/TornEdge";
import { GALLERY_ITEMS } from "@/lib/2026-photos";

export const metadata: Metadata = {
  title: "CONington 2026 in Review | CONington",
  description:
    "302 badge holders, three days of games, vendors, cosplay, and the Quest Through the COV -- relive CONington 2026 in photos and quotes from the people who made it.",
};

export default function ConingtonInReviewPage() {
  return (
    <div className="flex-1 bg-ink text-paper">
      {/* Hero / intro -- mirrors the home page hero: big blackletter
          headline, oversized star watermark, stamps for the headline
          stats, then the founder's note. */}
      <section className="relative overflow-hidden px-6 pt-12 pb-14 md:px-12 md:pt-14 md:pb-18">
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute -top-16 -right-10 rotate-[10deg] text-[14rem] leading-none text-pink/10 select-none sm:text-[18rem] md:-top-20 md:-right-16"
        >
          &#9733;
        </span>
        <div
          aria-hidden="true"
          className="bg-halftone pointer-events-none absolute bottom-0 left-0 h-56 w-56 -rotate-6 text-paper/10 sm:h-72 sm:w-72"
        />

        <div className="relative mx-auto max-w-4xl">
          <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
            The Weekend, In Review
          </p>
          <h1 className="font-blackletter text-misprint mt-3 text-[clamp(3rem,11vw,7rem)] leading-[0.85]">
            CONington 2026!
          </h1>

          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Stamp tone="pink" rotate={-8} size={116}>
              302
              <br />
              Badge
              <br />
              Holders
            </Stamp>
            <Stamp tone="paper" rotate={7} size={116}>
              Three
              <br />
              Days Of
              <br />
              Games
            </Stamp>
          </div>

          <blockquote className="mt-8 border-l-4 border-pink pl-6">
            <p className="font-display text-2xl leading-snug tracking-wide text-paper italic md:text-3xl">
              &ldquo;Grab your best friends, and don&rsquo;t sell out...&rdquo;
            </p>
            <footer className="mt-3 font-mono text-xs tracking-[0.25em] text-pink uppercase">
              &mdash; Tim Kask
            </footer>
          </blockquote>

          <div className="mt-8 max-w-2xl border-t-4 border-paper/20 pt-8">
            <p className="text-lg leading-relaxed text-paper/80">
              CONington 2026 brought together 302 badge holders across three
              days of games, vendors, cosplay, and the Quest Through the COV.
              This page is a collection of moments from that weekend &mdash;
              photos, videos, and memories from the people who made it
              everything it was. Thank you for being there. We will see you
              in 2027!
            </p>
            <p className="mt-4 font-mono text-xs tracking-[0.25em] text-paper/50 uppercase">
              &mdash; Shaun, Founder
            </p>
          </div>
        </div>
      </section>

      {/* Gallery -- photos and badge-holder quotes mixed together, like a
          corkboard, instead of two separate sections. */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div
          aria-hidden="true"
          className="bg-pink/15 pointer-events-none absolute inset-x-0 top-0 h-28 [clip-path:polygon(0_0,100%_0,100%_35%,0_100%)] sm:h-36 md:h-44"
        />
        <div className="relative px-6 pb-16 md:px-12">
          <div
            aria-hidden="true"
            className="bg-halftone pointer-events-none absolute top-0 left-1/2 h-56 w-56 -translate-x-1/2 text-paper/10 sm:h-72 sm:w-72"
          />
          <div className="relative mx-auto max-w-3xl border-t-4 border-paper pt-8 text-center">
            <span className="font-display normal-case inline-block bg-pink px-3 py-1 text-xs tracking-widest text-paper">
              The Gallery
            </span>
            <h2 className="font-display text-misprint mt-4 text-3xl tracking-tight text-paper uppercase md:text-5xl">
              CONington 2026 in Pictures &mdash; and What People Said
            </h2>
            <p className="mt-3 font-mono text-[11px] tracking-[0.2em] text-paper/50 uppercase">
              Photos by Glenn Poller, James Scott, and the CONington
              community
            </p>
          </div>

          <div className="relative mx-auto mt-10 max-w-6xl">
            <PhotoGallery items={GALLERY_ITEMS} />
          </div>
        </div>
      </section>
    </div>
  );
}
