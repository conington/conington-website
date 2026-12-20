import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ConventionCard, ListingRow } from "@/components/GamingDirectory";
import type { Day, Listing } from "@/data/gaming-listings";
import { getCalendarListings } from "@/lib/calendar-listings";
import { COVERED_AREAS, type CoveredArea } from "@/lib/covered-areas";
import { haversineMiles } from "@/lib/geo";

// A plain guide to tabletop gaming in one covered city: every weekly and
// monthly night within 30 miles, what's coming up, groups that post their
// own schedules, and conventions within a few hours' drive.

const LOCAL_MILES = 30;
const CONVENTION_MILES = 150;
const DAYS: Day[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NTH = ["", "1st", "2nd", "3rd", "4th"];

export const dynamic = "force-dynamic";

function findArea(slug: string): CoveredArea | undefined {
  return COVERED_AREAS.find((a) => a.slug === slug);
}

function shortCity(area: CoveredArea): string {
  return area.city.split(",")[0];
}

export async function generateMetadata({ params }: PageProps<"/gaming-calendar/[city]">): Promise<Metadata> {
  const area = findArea((await params).city);
  if (!area) return {};
  return {
    title: `Tabletop Gaming in ${area.city} | CONington Gaming Calendar`,
    description: `Board game nights, TTRPG groups, card game nights, LARPs and game stores in and around ${area.city}, plus conventions within a few hours' drive.`,
  };
}

// Within range of the city, by distance when the listing has coordinates.
// One with no exact address counts when its own city is this city.
function isNear(area: CoveredArea, l: Listing, miles: number): boolean {
  if (l.lat != null && l.lng != null) return haversineMiles(area.lat, area.lng, l.lat, l.lng) <= miles;
  return l.city.trim().toLowerCase().startsWith(area.city.toLowerCase());
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl tracking-[0.1em] text-pink uppercase md:text-3xl">{title}</h2>
      <div className="mt-5">{children}</div>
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

export default async function CityGuidePage({ params }: PageProps<"/gaming-calendar/[city]">) {
  await connection();
  const area = findArea((await params).city);
  if (!area) notFound();

  const all = await getCalendarListings();
  const byName = (a: Listing, b: Listing) => a.name.localeCompare(b.name);
  const local = all.filter((l) => l.category !== "convention" && isNear(area, l, LOCAL_MILES));

  const weekly = DAYS.map((day) => ({
    day,
    items: local.filter((l) => !l.date && !l.monthlyOn && l.days?.includes(day)).sort(byName),
  })).filter((g) => g.items.length > 0);
  const monthly = local
    .filter((l) => !l.date && l.monthlyOn)
    .sort(
      (a, b) =>
        DAYS.indexOf(a.monthlyOn!.day) - DAYS.indexOf(b.monthlyOn!.day) ||
        a.monthlyOn!.nth - b.monthlyOn!.nth ||
        byName(a, b),
    );
  const comingUp = local
    .filter((l) => l.date)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .slice(0, 12);
  const ongoing = local.filter((l) => !l.date && !l.monthlyOn && !l.days?.length).sort(byName);
  const conventions = all
    .filter((l) => l.category === "convention" && isNear(area, l, CONVENTION_MILES))
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));

  const placeCount = new Set(local.map((l) => l.venue ?? l.name)).size;
  const calendarHref = `/gaming-calendar?${new URLSearchParams({
    loc: area.city,
    lat: String(area.lat),
    lng: String(area.lng),
    r: String(LOCAL_MILES),
  })}`;

  return (
    <div className="flex-1 bg-ink px-6 py-14 text-paper md:px-12 md:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-xs tracking-[0.35em] text-pink uppercase">
          <Link href="/gaming-calendar" className="hover:underline">
            Gaming Calendar
          </Link>{" "}
          &middot; City guide
        </p>
        <h1 className="font-display mt-2 text-5xl text-paper uppercase md:text-7xl">
          Tabletop gaming in {shortCity(area)}
        </h1>
        <p className="mt-4 max-w-2xl text-paper/80">
          {placeCount > 0
            ? `${placeCount} ${placeCount === 1 ? "store, group or game night" : "stores, groups and game nights"} within ${LOCAL_MILES} miles of ${area.city}, checked by hand or pulled live from the hosts' own calendars.`
            : `We don't have game nights within ${LOCAL_MILES} miles of ${area.city} yet.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={calendarHref}
            className="cut-corners bg-pink px-5 py-2 font-display text-sm tracking-widest text-paper uppercase shadow-[4px_4px_0_var(--paper)] hover:opacity-90"
          >
            Open the {shortCity(area)} calendar
          </Link>
          <Link
            href="/gaming-calendar#add-listing"
            className="border-2 border-paper px-5 py-2 font-display text-sm tracking-widest text-paper uppercase hover:bg-paper/10"
          >
            Add a game night
          </Link>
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
            <p className="mb-4 text-sm text-paper/60">
              These stores and groups post their own schedules.
            </p>
            <Cards listings={ongoing} />
          </Section>
        )}

        {conventions.length > 0 && (
          <Section title="Conventions nearby">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {conventions.map((l) => (
                <ConventionCard key={l.id} listing={l} isToday={false} />
              ))}
            </div>
          </Section>
        )}

        <nav aria-label="Other city guides" className="mt-16 border-t-4 border-paper pt-8">
          <h2 className="font-display text-xl tracking-[0.15em] text-pink uppercase">Other city guides</h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {COVERED_AREAS.filter((a) => a.slug !== area.slug).map((a) => (
              <li key={a.slug}>
                <Link href={`/gaming-calendar/${a.slug}`} className="text-paper/80 underline hover:text-pink">
                  {a.city}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
