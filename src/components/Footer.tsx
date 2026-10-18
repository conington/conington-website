import { TornEdge } from "@/components/TornEdge";

const CONTACT_EMAIL = "shaunsmith@conington.org";

export function Footer() {
  return (
    <footer className="relative bg-ink text-paper">
      <TornEdge fill="ink" />

      <div className="flex justify-center pt-8">
        <a
          href="#top"
          className="cut-corners font-display border-2 border-paper/40 px-5 py-2 text-xs tracking-widest text-paper uppercase transition-colors hover:border-pink hover:text-pink"
        >
          &#8593; Back to Top
        </a>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 py-10 text-center sm:flex-row sm:justify-between sm:text-left md:px-12">
        <div className="flex items-center gap-3">
          <span className="font-blackletter text-misprint text-2xl">
            CONington
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-paper/50">
            Covington, KY
          </span>
        </div>
        <div className="flex flex-col items-center gap-1.5 sm:items-end">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-mono text-[10px] uppercase tracking-[0.25em] text-paper/50 transition-colors hover:text-pink"
          >
            Get in touch: {CONTACT_EMAIL}
          </a>
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-paper/50">
            &copy; {new Date().getFullYear()} CONington. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
