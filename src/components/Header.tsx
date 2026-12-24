import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { PrimaryNavLink } from "@/components/PrimaryNavLink";
import { promenadeLaunched } from "@/lib/vendor-launch";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/conington-2026-in-review", label: "CONington 2026 in Review" },
  { href: "/the-conington-post", label: "The CONington Post" },
  { href: "/community-events", label: "CONington in the Community" },
  { href: "/gaming-calendar", label: "Gaming Calendar" },
  { href: "/code-of-conduct", label: "Code of Conduct" },
] as const;

const VENDOR_LINK = {
  href: "/promenade-vendor-application",
  label: "Vendor Application",
} as const;

const desktopLinkClassName =
  "transition-colors hover:text-pink aria-[current=page]:text-pink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink";

const menuLinkClassName =
  "mx-auto block w-full max-w-6xl px-6 py-3 font-display text-base leading-none uppercase tracking-wide transition-colors hover:text-pink aria-[current=page]:text-pink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink md:px-12";

export async function Header() {
  // Read the clock on each request. A page built before Jan 1 would otherwise
  // keep its old menu until the next deploy.
  await connection();
  const navLinks = promenadeLaunched() ? [...NAV_LINKS, VENDOR_LINK] : NAV_LINKS;

  return (
    <header id="top" className="relative z-40 bg-ink text-paper">
      {/* Dateline strip -- newspaper masthead convention. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-ink px-6 py-1.5 text-paper md:px-12">
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-paper/70">
          Covington, KY &middot; Est. 2025
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-pink">
          Indie Tabletop Gaming Convention
        </span>
      </div>

      {/* Masthead lockup -- the logo badge tilts and overlaps into the
          wordmark rather than sitting in its own tidy box. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 py-6 md:px-12 md:py-8">
        <Link href="/" className="flex min-w-0 items-end gap-2 md:gap-3">
          <Image
            src="/logo-v2.png"
            alt="CONington dragon knight mascot"
            width={88}
            height={88}
            className="relative z-10 h-16 w-16 shrink-0 rotate-[-6deg] md:h-[88px] md:w-[88px]"
            priority
          />
          <span className="font-blackletter text-misprint relative -ml-1 text-4xl leading-none sm:text-5xl md:text-6xl">
            CONington
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden min-w-0 flex-nowrap items-center gap-y-2 font-display text-base uppercase tracking-wide xl:flex"
        >
          {navLinks.map((link, i) => (
            <span key={link.href} className="flex items-center">
              {i > 0 && (
                <span aria-hidden="true" className="mx-3 text-pink">
                  /
                </span>
              )}
              <PrimaryNavLink href={link.href} className={desktopLinkClassName}>
                {link.label}
              </PrimaryNavLink>
            </span>
          ))}
        </nav>

        {/* Phones and narrow laptops: a disclosure menu instead of a wrapping
            row of links. The panel is positioned against the header so it
            runs the full width of the masthead, under the pink bar. */}
        <details className="group ml-auto shrink-0 xl:hidden">
          <summary className="cut-corners flex cursor-pointer list-none items-center border-2 border-paper px-4 py-2 font-display text-base tracking-widest uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Menu</span>
            <span className="hidden group-open:inline">Close</span>
          </summary>
          <nav
            aria-label="Primary"
            className="absolute inset-x-0 top-full z-30 bg-ink"
          >
            <ul className="flex flex-col">
              {navLinks.map((link) => (
                <li key={link.href} className="border-b-2 border-pink">
                  <PrimaryNavLink href={link.href} className={menuLinkClassName}>
                    {link.label}
                  </PrimaryNavLink>
                </li>
              ))}
            </ul>
          </nav>
        </details>
      </div>

      {/* Masthead rule -- thick pink over thin black, newspaper double-rule. */}
      <div className="h-2 w-full bg-pink" />
      <div className="h-1 w-full bg-ink" />
    </header>
  );
}
