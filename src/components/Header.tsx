import Image from "next/image";
import Link from "next/link";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/conington-2026-in-review", label: "CONington 2026 in Review" },
  { href: "/the-conington-post", label: "The CONington Post" },
  { href: "/community-events", label: "CONington in the Community" },
  { href: "/gaming-calendar", label: "Gaming Calendar" },
] as const;

export function Header() {
  return (
    <header className="relative bg-ink text-paper">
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
        <Link href="/" className="flex items-end gap-2 md:gap-3">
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
          className="flex flex-wrap items-center gap-y-2 font-display text-sm uppercase tracking-wide"
        >
          {NAV_LINKS.map((link, i) => (
            <span key={link.href} className="flex items-center">
              {i > 0 && (
                <span aria-hidden="true" className="mx-3 text-pink">
                  /
                </span>
              )}
              <Link
                href={link.href}
                className="transition-colors hover:text-pink"
              >
                {link.label}
              </Link>
            </span>
          ))}
        </nav>
      </div>

      {/* Masthead rule -- thick pink over thin black, newspaper double-rule. */}
      <div className="h-2 w-full bg-pink" />
      <div className="h-1 w-full bg-ink" />
    </header>
  );
}
