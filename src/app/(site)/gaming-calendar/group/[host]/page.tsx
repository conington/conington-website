import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FollowHostButton } from "@/components/FollowHostButton";
import { ConventionCard, ListingRow } from "@/components/GamingDirectory";
import type { Day, Listing } from "@/data/gaming-listings";
import { getCalendarListings } from "@/lib/calendar-listings";
import { hostOf, hostSlug } from "@/lib/listing-host";

// One store or group's page: every night it runs on the calendar, where,
// and a Follow button. Built from the same listings as the calendar, so it
// stays current without its own data. These are other people's events:
// the page says so and points to the host for tickets and sign-ups.

const DAYS: Day[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NTH = ["", "1st", "2nd", "3rd", "4th"];

export const dynamic = "force-dynamic";

async function findHost(slug: string) {
  const all = await getCalendarListings();
  const listings = all.filter((l) => hostSlug(hostOf(l).key) === slug);
  if (listings.length === 0) return null;
  return { label: hostOf(listings[0]).label, key: hostOf(listings[0]).key, listings };
}

export async function generateMetadata({ params }: PageProps<"/gaming-calendar/group/[host]">): Promise<Metadata> {
  const host = await findHost((await params).host);
  if (!host) return {};
  const cities = Array.from(new Set(host.listings.map((l) => l.city))).slice(0, 3).join(", ");
  return {
    title: `${host.label} | CONington Gaming Calendar`,
    description: `Game nights and events from ${host.label} in ${cities}, on the free CONington Gaming Calendar.`,
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl tracking-[0.1em] text-pink uppercase md:text-3xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Cards({ listings }: { listings: Listing[] }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {listings.map((l) => (
        <ListingRow key={l.id} listing={l} isToday={false} />
      ))}
    </div>
  );
}

export default async function HostPage({ params }: PageProps<"/gaming-calendar/group/[host]">) {
  await connection();
  const host = await findHost((await params).host);
  if (!host) notFound();

  const byName = (a: Listing, b: Listing) => a.name.localeCompare(b.name);
  // CONington's own nights get CONington's own wording, not the third-party note.
  const ours = host.listings.every((l) => l.coningtonHosted);
  const nights = host.listings.filter((l) => l.category !== "convention");
  const weekly = DAYS.map((day) => ({
    day,
    items: nights.filter((l) => !l.date && !l.monthlyOn && l.days?.includes(day)).sort(byName),
  })).filter((g) => g.items.length > 0);
  const monthly = nights
    .filter((l) => !l.date && l.monthlyOn)
    .sort((a, b) => DAYS.indexOf(a.monthlyOn!.day) - DAYS.indexOf(b.monthlyOn!.day) || a.monthlyOn!.nth - b.monthlyOn!.nth);
  const comingUp = nights.filter((l) => l.date).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 20);
  const ongoing = nights.filter((l) => !l.date && !l.monthlyOn && !l.days?.length).sort(byName);
  const conventions = host.listings.filter((l) => l.category === "convention");

  const cities = Array.from(new Set(host.listings.map((l) => l.city)));
  const venues = Array.from(new Set(host.listings.map((l) => l.venue).filter((v): v is string => Boolean(v))));
  const website = host.listings.find((l) => !l.link.startsWith("/") && !/\/events?\//i.test(l.link))?.link
    ?? host.listings.find((l) => !l.link.startsWith("/"))?.link;

  return (
    <div className="flex-1 bg-ink px-6 py-14 text-paper md:px-12 md:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
          <Link href="/gaming-calendar" className="hover:underline">
            Gaming Calendar
          </Link>{" "}
          &middot; Store or group
        </p>
        <h1 className="font-display mt-2 text-5xl text-paper uppercase md:text-7xl">{host.label}</h1>
        <p className="mt-4 max-w-2xl text-paper/80">
          {host.listings.length} {host.listings.length === 1 ? "listing" : "listings"} on the calendar
          {cities.length > 0 && ` in ${cities.join(" and ")}`}
          {venues.length === 1 && `, at ${venues[0]}`}.{" "}
          {ours
            ? "These are CONington's own community nights."
            : "These nights are run by their hosts, not by CONington: check with them for tickets, sign-ups and changes."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <FollowHostButton hostKey={host.key} label={host.label} />
          {website && (
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className="cut-corners bg-pink px-5 py-2 font-display text-sm tracking-widest text-paper uppercase shadow-[4px_4px_0_var(--paper)] hover:opacity-90"
            >
              Their page
            </a>
          )}
          {!ours && (
          <Link
            href="/gaming-calendar#fix-listing"
            className="border-2 border-paper px-5 py-2 font-display text-sm tracking-widest text-paper uppercase hover:bg-paper/10"
          >
            Fix or claim
          </Link>
          )}
        </div>

        {weekly.length > 0 && (
          <Section title="Every week">
            <div className="space-y-8">
              {weekly.map((g) => (
                <div key={g.day}>
                  <h3 className="font-display mb-3 text-lg tracking-[0.15em] text-paper uppercase">{g.day}s</h3>
                  <Cards listings={g.items} />
                </div>
              ))}
            </div>
          </Section>
        )}
        {monthly.length > 0 && (
          <Section title="Every month">
            <p className="mb-4 text-sm text-paper/60">
              {monthly
                .map((l) => `${NTH[l.monthlyOn!.nth]} ${l.monthlyOn!.day}`)
                .filter((v, i, arr) => arr.indexOf(v) === i)
                .join(", ")}
            </p>
            <Cards listings={monthly} />
          </Section>
        )}
        {comingUp.length > 0 && (
          <Section title="Coming up">
            <Cards listings={comingUp} />
          </Section>
        )}
        {ongoing.length > 0 && (
          <Section title="Check their calendar">
            <p className="mb-4 text-sm text-paper/60">They post their own schedule.</p>
            <Cards listings={ongoing} />
          </Section>
        )}
        {conventions.length > 0 && (
          <Section title="Conventions">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {conventions.map((l) => (
                <ConventionCard key={l.id} listing={l} isToday={false} />
              ))}
            </div>
          </Section>
        )}

        <p className="mt-16 border-t-4 border-paper pt-8 text-sm text-paper/70">
          <Link href="/gaming-calendar" className="underline hover:text-pink">
            Back to the full Gaming Calendar
          </Link>
        </p>
      </div>
    </div>
  );
}
