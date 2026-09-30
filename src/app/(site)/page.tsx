import Image from "next/image";
import Link from "next/link";
import { TornEdge } from "@/components/TornEdge";
import { SenderSignupForm } from "@/components/SenderSignupForm";

const FACEBOOK_URL = "https://www.facebook.com/CONingtonKY";
const INSTAGRAM_URL = "https://www.instagram.com/coningtoncov/?hl=en";
const KICKSTARTER_URL =
  "https://www.kickstarter.com/projects/conington2027/conington-2027-indie-tabletop-gaming-convention";

export default function Home() {
  return (
    <>
      {/* Hero -- big, asymmetric, off-center, and the loudest thing on the
          site: overlapping elements, an oversized graphic star, and a
          double-print headline instead of everything sitting in tidy,
          non-overlapping boxes. */}
      <section className="relative overflow-hidden bg-ink px-6 pb-16 pt-12 text-paper md:px-12 md:pb-14 md:pt-14">
        <span
          aria-hidden="true"
          className="font-display pointer-events-none absolute -bottom-16 -left-10 rotate-[-8deg] text-[16rem] leading-none text-pink/10 select-none sm:text-[22rem] md:-bottom-24 md:-left-16"
        >
          &#9733;
        </span>
        <div
          aria-hidden="true"
          className="bg-halftone pointer-events-none absolute -top-10 -right-10 h-64 w-64 rotate-12 text-pink/20 sm:h-80 sm:w-80"
        />
        <div
          aria-hidden="true"
          className="bg-halftone pointer-events-none absolute -bottom-6 left-1/3 h-40 w-40 -rotate-6 text-paper/10 sm:h-56 sm:w-56"
        />

        <div className="relative mx-auto flex max-w-5xl flex-col gap-12">
          <div className="flex max-w-2xl flex-col items-start gap-6">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs uppercase tracking-[0.35em] text-pink">
                Covington, KY
              </span>
              <span aria-hidden="true" className="h-px w-10 bg-paper/40" />
              <span className="font-mono text-xs uppercase tracking-[0.35em] text-paper/60">
                Est. 2025
              </span>
            </div>

            <h1 className="font-blackletter text-misprint text-[clamp(3.5rem,13vw,9.5rem)] leading-[0.82] tracking-tight">
              CONington
            </h1>

            <p className="font-display max-w-xl text-2xl leading-tight tracking-wide uppercase text-paper/90 sm:text-3xl">
              Indie Tabletop Gaming Convention
            </p>
            <p className="max-w-md text-base text-paper/70">
              Built by gamers, for gamers, all year round &mdash; a
              convention and a community rooted right here in Covington, KY.
            </p>

            <p
              className="font-display mt-2 text-xl tracking-wide uppercase sm:text-2xl"
              style={{
                background:
                  "linear-gradient(90deg, #ff3b30, #ff9500, #ffcc00, #34c759, #007aff, #5856d6, #af52de)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              Where All Are Welcome At Our Tables!
            </p>

            <Link
              href="/community-events"
              className="cut-corners font-display inline-block border-4 border-pink bg-pink px-8 py-4 text-lg tracking-widest text-paper uppercase shadow-[6px_6px_0_var(--paper)] transition-all hover:bg-ink hover:text-pink hover:shadow-[10px_10px_0_var(--pink)]"
            >
              See What&rsquo;s Coming Up
            </Link>
          </div>
        </div>
      </section>

      {/* CONington 2027 teaser -- the announcement + dice-giveaway graphics
          already carry all the branding/copy, so they ARE the section.
          Both click straight through to the Kickstarter campaign. */}
      <section className="relative overflow-hidden bg-ink text-paper">
        {/* Checkered strips, top and bottom -- Vans-slip-on black/pink
            checkerboard, framing the section like checkered flag tape. */}
        <div
          aria-hidden="true"
          className="h-4 w-full sm:h-5"
          style={{
            backgroundImage:
              "linear-gradient(45deg, var(--pink) 25%, transparent 25%, transparent 75%, var(--pink) 75%), linear-gradient(45deg, var(--pink) 25%, transparent 25%, transparent 75%, var(--pink) 75%)",
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 10px 10px",
            backgroundColor: "var(--ink)",
          }}
        />

        <div
          aria-hidden="true"
          className="stripes-march pointer-events-none absolute inset-0 opacity-[0.09]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-45deg, var(--pink) 0px, var(--pink) 22px, transparent 22px, transparent 44px)",
          }}
        />

        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 px-6 py-12 md:px-12">
          <a
            href={KICKSTARTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full max-w-2xl border-4 border-pink shadow-[6px_6px_0_var(--pink)] transition-transform hover:scale-[1.02]"
          >
            <Image
              src="/promo-2027/conington-2027-announcement.png"
              alt="CONington 2027 -- Indie Tabletop Gaming Convention, October 8-10, 2027, Covington, KY -- back on Kickstarter"
              width={1552}
              height={873}
              className="h-auto w-full"
              priority
            />
          </a>

          <a
            href={KICKSTARTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full max-w-md border-4 border-pink shadow-[6px_6px_0_var(--pink)] transition-transform hover:scale-[1.02]"
          >
            <Image
              src="/promo-2027/dice-giveaway.png"
              alt="Custom Dice Set Giveaway -- click the Kickstarter link and select Notify Me on Launch for a chance to win a custom dice set made by Shaun"
              width={940}
              height={788}
              className="h-auto w-full"
            />
          </a>

          <a
            href={KICKSTARTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cut-corners font-display inline-block border-4 border-pink bg-pink px-8 py-4 text-lg tracking-widest text-paper uppercase shadow-[6px_6px_0_var(--paper)] transition-all hover:bg-ink hover:text-pink hover:shadow-[10px_10px_0_var(--pink)]"
          >
Follow us on Kickstarter
          </a>
        </div>

        <div
          aria-hidden="true"
          className="relative h-4 w-full sm:h-5"
          style={{
            backgroundImage:
              "linear-gradient(45deg, var(--pink) 25%, transparent 25%, transparent 75%, var(--pink) 75%), linear-gradient(45deg, var(--pink) 25%, transparent 25%, transparent 75%, var(--pink) 75%)",
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 10px 10px",
            backgroundColor: "var(--ink)",
          }}
        />
      </section>

      {/* Latest news -- newspaper column treatment for the zine. A diagonal
          pink wash replaces a plain horizontal band for harsher, more
          confident color blocking behind the masthead-style header. */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div
          aria-hidden="true"
          className="bg-pink/15 pointer-events-none absolute inset-x-0 top-0 h-28 [clip-path:polygon(0_0,100%_0,100%_35%,0_100%)] sm:h-36 md:h-44"
        />
        <div className="relative px-6 pb-14 md:px-12">
          <div
            aria-hidden="true"
            className="bg-halftone pointer-events-none absolute top-0 left-1/2 h-56 w-56 -translate-x-1/2 text-paper/10 sm:h-72 sm:w-72"
          />
          <div className="relative mx-auto max-w-3xl border-t-4 border-paper pt-8 text-center">
            <div className="mb-4 flex items-center justify-center gap-3 font-mono text-[11px] tracking-[0.3em] text-paper/50 uppercase">
              <span>Vol. 1 &middot; No. 1</span>
            </div>
            <span className="font-display normal-case inline-block bg-pink px-3 py-1 text-xs tracking-widest text-paper">
              LaTeST NEWS
            </span>
            <h2 className="font-display text-misprint mt-4 text-3xl tracking-tight text-paper uppercase md:text-5xl">
              The CONington Post
            </h2>
            <p className="mt-4 text-paper/70">
              All the CONington news that&rsquo;s fit to photocopy. Read the
              latest issue and catch up on what CONington has been up to.
            </p>
            <Link
              href="/the-conington-post"
              className="font-display mt-6 inline-block border-4 border-paper px-6 py-3 text-sm tracking-widest text-paper uppercase transition-all hover:border-pink hover:text-pink hover:shadow-[6px_6px_0_var(--pink)]"
            >
              Read The CONington Post
            </Link>
          </div>
        </div>
      </section>

      {/* Newsletter signup */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <TornEdge fill="pink" />
        <div
          aria-hidden="true"
          className="bg-pink pointer-events-none absolute inset-x-0 bottom-0 z-0 h-14 [clip-path:polygon(0_100%,100%_45%,100%_100%)] sm:h-20 md:h-24"
        />
        <div className="relative z-10 px-6 pb-14 md:px-12">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="font-display text-misprint text-3xl tracking-tight uppercase md:text-5xl">
              Get The CONington Post
            </h2>
            <p className="mt-4 text-paper/70">
              Drop your email and we&rsquo;ll let you know when a new
              issue lands.
            </p>
          </div>
          <div className="mx-auto mt-8 max-w-xl">
            <SenderSignupForm />
          </div>
        </div>
      </section>

      {/* Social */}
      <section className="relative bg-ink text-paper">
        <TornEdge fill="pink" />
        <div className="px-6 pb-14 text-center md:px-12">
          <h2 className="font-display text-misprint text-2xl tracking-tight text-paper uppercase md:text-3xl">
            Follow Along
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-display border-4 border-paper px-6 py-3 text-sm tracking-widest text-paper uppercase transition-all hover:border-pink hover:text-pink hover:shadow-[6px_6px_0_var(--pink)]"
            >
              Facebook
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-display border-4 border-paper px-6 py-3 text-sm tracking-widest text-paper uppercase transition-all hover:border-pink hover:text-pink hover:shadow-[6px_6px_0_var(--pink)]"
            >
              Instagram
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
