import type { Metadata } from "next";

// Public, indexable page. This app has no sitemap to update.
// Wording is the published Code of Conduct; keep it verbatim.

export const metadata: Metadata = {
  title: "Code of Conduct",
  description: "The CONington Code of Conduct.",
  robots: {
    index: true,
    follow: true,
  },
};

const mailtoClassName =
  "break-words text-pink underline decoration-pink decoration-2 underline-offset-2 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink";

export default function CodeOfConductPage() {
  return (
    <article className="flex-1 bg-ink text-paper">
      <div className="mx-auto w-full max-w-3xl px-6 py-12 md:px-12 md:py-16">
        <h1 className="font-display text-misprint text-4xl leading-[0.95] tracking-tight text-balance text-paper uppercase sm:text-5xl md:text-6xl">
          CONington Code of Conduct
        </h1>
        <div className="mt-5 h-1 w-16 bg-pink" aria-hidden="true" />

        <div className="mt-10 flex flex-col gap-10 text-base leading-7 text-paper md:text-lg md:leading-8">
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              The short version
            </h2>
            <p>
              Don&apos;t be an asshole. That&apos;s honestly most of it. The
              rest of this page is the long version, because spelling it out
              helps.
            </p>
            <p>
              This applies everywhere CONington shows up: the convention
              (CONington 2027, Oct 8-10, 2027, all over Covington), our
              community game nights and other events, and our online spaces
              (Facebook, Instagram, Reddit, our Kickstarter page and comments,
              and our Discord).
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              All are welcome at our tables
            </h2>
            <p>
              We mean it. Be kind. Make room. Assume the new person at the
              table is going to be your favorite player by the end of the game.
              Nobody has to earn a seat here.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              No harassment, hate, or discrimination
            </h2>
            <p>
              Not here, not online, not &quot;just joking.&quot; That includes
              anything targeting someone&apos;s race, ethnicity, religion,
              national origin, sex, gender identity or expression, sexual
              orientation, disability, age, body, appearance, or how long
              they&apos;ve been gaming. Slurs, threats, stalking, intimidation,
              and following someone around after they&apos;ve told you to stop
              are all out.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              Consent and personal space
            </h2>
            <ul className="list-disc space-y-2 pl-6 marker:text-pink">
              <li>Ask before you touch anyone or their cosplay or props.</li>
              <li>
                Ask before you take photos or video of people. If they say no,
                that&apos;s the answer.
              </li>
              <li>
                &quot;No&quot; means no. &quot;Not now&quot; means no. Silence
                means no.
              </li>
              <li>
                Give people room, especially at booths, at tables, and in
                crowds.
              </li>
            </ul>
            <p>
              Heads-up: official CONington photographers may be taking event
              photos. If you&apos;d rather not be in them, just tell the
              photographer.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              At the table
            </h2>
            <ul className="list-disc space-y-2 pl-6 marker:text-pink">
              <li>Respect your GM and your fellow players.</li>
              <li>
                Respect safety tools, such as the X-Card or Lines and Veils. No
                arguing, no explaining, no eye-rolling. Just adjust and keep
                playing.
              </li>
              <li>Share the spotlight. Let the quiet player have their moment.</li>
              <li>Play fair. Winning by being a jerk isn&apos;t winning.</li>
            </ul>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              Everybody follows this
            </h2>
            <p>
              Vendors, volunteers, GMs, guests, and the four of us who own this
              thing (Shaun, Steve, Scott, and Michael) all follow it. Nobody
              gets a pass, least of all us.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              How to report a problem
            </h2>
            <p>
              If something happens to you or you see it happen to someone else:
            </p>
            <ul className="list-disc space-y-2 pl-6 marker:text-pink">
              <li>Find a CONington organizer at the event, or</li>
              <li>
                Contact us at{" "}
                <a
                  href="mailto:shaunsmith@conington.org"
                  className={mailtoClassName}
                >
                  shaunsmith@conington.org
                </a>
                .
              </li>
            </ul>
            <p>
              We take every report seriously, we look into each one, and we
              keep them as private as we possibly can. You don&apos;t need
              proof, and you don&apos;t need to have it all figured out. Just
              tell us.
            </p>
            <p>
              If anyone is in danger or there&apos;s an emergency, call 911
              first.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              What happens next
            </h2>
            <p>
              If someone breaks this code, the response depends on the
              situation: a quiet word, a warning, or a request to leave. Serious
              stuff can mean a ban from future CONington events. We decide based
              on what keeps our community safe, not on who you are or who you
              know.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-balance text-pink uppercase md:text-3xl">
              The end
            </h2>
            <p>Be cool, be kind, roll some dice. See you at the tables!</p>
            <p>CONington, LLC</p>
          </section>
        </div>
      </div>
    </article>
  );
}
