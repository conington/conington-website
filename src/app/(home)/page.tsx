import type { ReactNode } from "react";
import Link from "next/link";
import { HomeInteractions } from "@/components/home/HomeInteractions";
import { QuestParty } from "@/components/home/QuestParty";
import { SenderSignupForm } from "@/components/SenderSignupForm";

const FACEBOOK_URL = "https://www.facebook.com/CONingtonKY";
const INSTAGRAM_URL = "https://www.instagram.com/coningtoncov/";
const KICKSTARTER_URL =
  "https://www.kickstarter.com/projects/conington2027/conington-2027-indie-tabletop-gaming-convention";
const VENDOR_URL =
  "https://register.cardboardconnect.com/conington/2027/promenade-vendor-booth";
const VAST_GRIMM_REEL = "https://www.facebook.com/reel/944933168344345/";
const CASTLES_REEL = "https://www.facebook.com/reel/1123735260416426/";
const CREATURE_CURATION_URL = "https://creaturecuration.com/";
const VAST_GRIMM_URL = "https://creaturecuration.com/vast-grimm/";
const TROLL_LORD_URL = "https://trolllord.com/";
const DISCORD_URL = "https://discord.gg/6R25Yua66";
const COMMUNITY_EVENTS_HREF = "/community-events";

const VAST_GRIMM_PLUGIN = `https://www.facebook.com/plugins/video.php?height=476&href=${encodeURIComponent(VAST_GRIMM_REEL)}&show_text=false&width=267&t=0`;

const CITY_ORDER = [
  "Covington, KY",
  "Cincinnati, OH",
  "Dayton, OH",
  "Louisville, KY",
  "Columbus, OH",
];

type CalendarEvent = {
  /** Last calendar day the event is still current, or null when it recurs. */
  end: string | null;
  city: string;
  date: string;
  title: string;
  star?: boolean;
  place: string;
};

const CALENDAR: CalendarEvent[] = [
  {
    end: "2026-10-15",
    city: "Cincinnati, OH",
    date: "Oct 15, 2026",
    title: "Thursday Board Game Night",
    place: "TimeWarp Cards & Comics, Cincinnati, OH",
  },
  {
    end: "2026-10-18",
    city: "Dayton, OH",
    date: "Oct 16-18, 2026",
    title: "Tsukicon",
    place: "Dayton, OH",
  },
  {
    end: "2026-10-17",
    city: "Cincinnati, OH",
    date: "Oct 17, 2026",
    title: "Zinecinnati",
    place: "Cincinnati, OH",
  },
  {
    end: null,
    city: "online",
    date: "Every Friday",
    title: "Friday Night Crusades",
    star: true,
    place: "troll-lord",
  },
  {
    end: "2026-11-08",
    city: "Louisville, KY",
    date: "Nov 6-8, 2026",
    title: "Game Con Junction",
    star: true,
    place: "Louisville, KY",
  },
  {
    end: "2026-11-08",
    city: "Dayton, OH",
    date: "Nov 6-8, 2026",
    title: "Battlefront: Dayton",
    place: "Dayton, OH",
  },
  {
    end: "2026-12-06",
    city: "Columbus, OH",
    date: "Dec 4-6, 2026",
    title: "GalaxyCon Columbus",
    place: "Columbus, OH",
  },
  {
    end: "2027-10-10",
    city: "Covington, KY",
    date: "Oct 8-10, 2027",
    title: "CONington 2027",
    star: true,
    place: "Covington, KY",
  },
];

const BALLOT = [
  ["Trixy", "Half-orc Skald/Monk"],
  ["Ari", "Human Druid"],
  ["Vilburg", "Human Wizard/Burglar"],
  ["Diarmuid", "Human Bard"],
  ["Eoin", "Human Rune Mark"],
  ["Alexa Monger", "Human Archer/Thief"],
  ["Connor McDougal", "Human Warrior Priest"],
] as const;

// The calendar date is read at render time and the page refreshes daily,
// same as the gaming calendar, so a past show drops off without a redeploy.
export const revalidate = 86400;

function easternCalendarDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function coverLine(events: CalendarEvent[]): string {
  const found: string[] = [];
  let online = false;
  for (const event of events) {
    if (event.city === "online") online = true;
    else if (!found.includes(event.city)) found.push(event.city);
  }
  found.sort((a, b) => {
    const ia = CITY_ORDER.indexOf(a);
    const ib = CITY_ORDER.indexOf(b);
    return (ia < 0 ? 100 : ia) - (ib < 0 ? 100 : ib) || a.localeCompare(b);
  });
  let line = found.join(" · ");
  if (online) line += line ? " · plus online events" : "online events";
  return line ? `Covers ${line}.` : "";
}

function ExternalLink({
  href,
  className,
  id,
  children,
}: {
  href: string;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <a id={id} className={className} href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Star({
  className,
  viewBox,
  d,
  fill,
}: {
  className: string;
  viewBox: string;
  d: string;
  fill: string;
}) {
  return (
    <svg className={className} viewBox={viewBox} aria-hidden="true">
      <path d={d} fill={fill} stroke="#000" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

const STAR_D = "M20 3l3 11 11 1-8 7 3 11-9-6-9 6 3-11-8-7 11-1z";
const STAR_B = "M18 2l3 10 10 1-8 6 3 10-8-6-8 6 3-10-8-6 10-1z";

export default function Home() {
  const today = easternCalendarDate();
  const upcoming = CALENDAR.filter((event) => event.end === null || event.end >= today);

  return (
    <div className="v14-home">
      <div className="site-header">
        <div className="wrap">
          <div className="hero">
            <div>
              <div className="brand">
                <img
                  src="/home/logo.webp"
                  alt="CONington logo: a pink dragon knight in green armor with a helmet, sword, and shield"
                  fetchPriority="high"
                />
                <div>
                  <h1 className="wordmark">
                    CON<b>ington</b>
                  </h1>
                  <p className="tagline">Indie Tabletop Gaming Convention</p>
                </div>
              </div>
              <p className="hero-copy">
                Built by gamers, for gamers, all year round. A convention and a community rooted right here in Covington, KY.
              </p>
              <figure className="pull">
                <blockquote>
                  &ldquo;Grab your best friends, and don&rsquo;t sell out...&rdquo;
                </blockquote>
                <figcaption>&mdash; Tim Kask</figcaption>
              </figure>
              <div className="when">
                <span className="chip">CONington 2027</span>
                <span className="chip">October 8-10, 2027</span>
                <span className="chip">Covington, KY</span>
              </div>
            </div>
            <div className="con-side">
              <div className="ks-flyer">
                <p className="eyebrow">CONington 2027 on Kickstarter</p>
                <h2>Help us hit $5,000</h2>
                <p className="goal">
                  Then help us <span>pass it.</span>
                </p>
                <p>
                  Back CONington 2027 and help bring indie tabletop gaming back to Covington,{" "}
                  <span className="ks-dates">October 8&#8209;10, 2027</span>.
                </p>
                <p className="deadline">Kickstarter ends November 7, 2026.</p>
                <ExternalLink className="btn-ks" href={KICKSTARTER_URL}>
                  Get your badge on Kickstarter
                </ExternalLink>
              </div>
              <article className="vendor-card" id="vendor-card">
                <p className="eyebrow">Vendors</p>
                <h3>
                  Want to join our <span className="epic">EPIC</span> vendor list?
                </h3>
                <p>
                  Makers, designers, and shops: apply for a promenade vendor booth through Cardboard Connect.
                </p>
                <ExternalLink id="vendor-apply" className="btn-ks dark-shadow" href={VENDOR_URL}>
                  Apply on Cardboard Connect
                </ExternalLink>
              </article>
            </div>
          </div>
        </div>
      </div>

      <section id="community" aria-labelledby="comm-h">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="comm-h">Up Next</h2>
            <p>No need to wait for con weekend. CONington Community keeps the tables open all year.</p>
          </div>
          <div className="events">
            <div className="up-col">
              <div className="ev-list">
                <article className="ticket">
                  <Link
                    className="stub"
                    href={COMMUNITY_EVENTS_HREF}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="mo">Oct</span>
                    <span className="day">21</span>
                    <span className="adm">Admit one</span>
                  </Link>
                  <div className="ev-body">
                    <h3>
                      <Link href={COMMUNITY_EVENTS_HREF}>Vaesen: The Silver of the Sea</Link>
                    </h3>
                    <p className="meta">Wednesday, October 21, 2026 | 6-10pm</p>
                    <p>Dice on Draft, 20 E 5th St, Covington, KY</p>
                    <p>Year Zero Engine | Always free | Limited seats</p>
                    <Link className="rsvp" href={COMMUNITY_EVENTS_HREF}>
                      RSVP
                    </Link>
                  </div>
                </article>
                <article className="ticket">
                  <Link
                    className="stub"
                    href={COMMUNITY_EVENTS_HREF}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="mo">Nov</span>
                    <span className="day">15</span>
                    <span className="adm">Admit one</span>
                  </Link>
                  <div className="ev-body">
                    <h3>
                      <Link href={COMMUNITY_EVENTS_HREF}>The Hollow Season</Link>
                    </h3>
                    <p className="meta">Sunday, November 15, 2026 | 12-4pm</p>
                    <p>Fei House, 640 Main St, Covington, KY</p>
                    <p>A one-shot set in early colonial Virginia | Limited seats</p>
                    <Link className="rsvp" href={COMMUNITY_EVENTS_HREF}>
                      RSVP
                    </Link>
                  </div>
                </article>
              </div>
            </div>
            <div className="cal-fit">
              <aside className="cal" aria-labelledby="cal-h">
                <h3 id="cal-h">Gaming Calendar</h3>
                <p className="cal-cover">{coverLine(upcoming)}</p>
                <ul id="cal-list">
                  {upcoming.map((event) => (
                    <li key={event.title} data-city={event.city}>
                      <span className="d">{event.date}</span>
                      <div>
                        <b>
                          {event.star ? (
                            <>
                              <span className="star" aria-hidden="true">
                                ★
                              </span>{" "}
                            </>
                          ) : null}
                          {event.title}
                        </b>
                        <span>
                          {event.place === "troll-lord" ? (
                            <>
                              <ExternalLink className="tlg" href={TROLL_LORD_URL}>
                                Troll Lord Games
                              </ExternalLink>
                              , online via Discord
                            </>
                          ) : (
                            event.place
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <Link className="more" href="/gaming-calendar">
                  See the whole calendar
                </Link>
              </aside>
            </div>
          </div>
        </div>
      </section>

      <section id="face-time" aria-labelledby="ft-h">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="ft-h">Face Time</h2>
            <p>The latest from The Face&apos;s video series.</p>
          </div>
          <div className="ft">
            <div className="tape-x tape-x-l" aria-hidden="true">
              <span className="tape tape-1" />
              <span className="tape tape-2" />
            </div>
            <div className="tape-x tape-x-r" aria-hidden="true">
              <span className="tape tape-3" />
              <span className="tape tape-4" />
              <span className="tape tape-5" />
            </div>
            <div className="ft-side ft-side-l" aria-hidden="true">
              <Star className="doodle d-star d-star-a" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
              <Star className="doodle d-star d-star-c" viewBox="0 0 40 40" d={STAR_D} fill="#f2ede2" />
              <Star className="doodle d-star d-star-d" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
              <Star className="doodle d-star d-star-e" viewBox="0 0 40 40" d={STAR_D} fill="#f2ede2" />
            </div>
            <div className="ft-video">
              <div className="video-slot reel" data-video="face-time-latest">
                <div className="reel-frame">
                  <img
                    className="reel-still"
                    alt=""
                    width={540}
                    height={960}
                    src="/home/reel-still.jpg"
                    fetchPriority="high"
                  />
                  <ExternalLink className="reel-fallback" href={VAST_GRIMM_REEL}>
                    <span className="play" aria-hidden="true" />
                    <span className="reel-fallback-label">Watch The Face on Facebook</span>
                  </ExternalLink>
                  <iframe
                    src={VAST_GRIMM_PLUGIN}
                    width={267}
                    height={476}
                    style={{ border: "none", overflow: "hidden" }}
                    scrolling="no"
                    allowFullScreen
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    title="Face Time, Vast Grimm"
                  />
                </div>
              </div>
              <ExternalLink className="watch-fb" href={VAST_GRIMM_REEL}>
                Watch on Facebook
              </ExternalLink>
            </div>
            <div className="ft-notes">
              <h3 id="ft-title">Vast Grimm</h3>
              <p id="ft-blurb">
                Host The Face spotlights Vast Grimm from{" "}
                <ExternalLink className="tlg" href={CREATURE_CURATION_URL}>
                  Creature Curation
                </ExternalLink>
                : a rules-light, art-filled, punk-fueled sci-fi horror RPG about the last humans surviving a universe overrun by parasitic würms.
              </p>
              <ExternalLink className="ft-link" href={VAST_GRIMM_URL}>
                Check out Vast Grimm
              </ExternalLink>
              <div className="ft-prev" id="ft-prev">
                <h3>Previous episodes</h3>
                <ul>
                  <li>
                    <a href={CASTLES_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Castles &amp; Crusades
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="ft-side ft-side-r" aria-hidden="true">
              <Star className="doodle d-star d-star-b" viewBox="0 0 36 36" d={STAR_B} fill="#f2ede2" />
              <Star className="doodle d-star d-star-f" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
              <Star className="doodle d-star d-star-g" viewBox="0 0 40 40" d={STAR_D} fill="#f2ede2" />
              <Star className="doodle d-star d-star-h" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
            </div>
          </div>
        </div>
      </section>

      <section id="quest" aria-labelledby="quest-h">
        <div className="wrap">
          <div className="quest-band">
            <div>
              <h2 className="qtitle" id="quest-h">
                <span className="q1">Quest</span>
                <br />
                <span className="q2">through the</span>
                <span className="q3">Cov</span>
              </h2>
            </div>
            <div>
              <p className="lede">
                Quest through the Cov is CONington&apos;s immersive adventure for badge holders, mixing role-playing game, choose-your-own-adventure story, and scavenger hunt. Pick one of seven heroes and follow their story through historic downtown Covington, making choices at every stop, with light RPG rules inspired by Castles &amp; Crusades from{" "}
                <ExternalLink className="tlg" href={TROLL_LORD_URL}>
                  Troll Lord Games
                </ExternalLink>
                . It&apos;s built from the Celtic campaign CONington&apos;s organizers have been playing for three years. Look over the 7 characters below.
              </p>
              <div className="when">
                <span className="chip">At CONington 2027</span>
                <span className="chip">October 8-10, 2027</span>
              </div>
            </div>
          </div>

          <h3 className="sub-head">Meet the Party</h3>
          <QuestParty />

          <div className="pollbox vote-soon" aria-describedby="poll-note">
            <h3 id="poll-h">Who would you play?</h3>
            <div className="intro">
              <p>Seven characters. One vote.</p>
              <p className="small" id="poll-note">
                Mittens comes with Ari, so Mittens is not on the ballot. Voting opens soon.
              </p>
            </div>
            <div className="ballots">
              {BALLOT.map(([name, role]) => (
                <div className="ballot" key={name}>
                  <span className="bname">{name}</span>
                  <span className="bcls">{role}</span>
                </div>
              ))}
            </div>
            <p className="vote-soon-status">Voting opens soon</p>
          </div>
        </div>
      </section>

      <section className="post-signup" aria-labelledby="post-signup-h">
        <div className="wrap">
          <h2 id="post-signup-h">Get The CONington Post</h2>
          <p>Drop your email and we&rsquo;ll let you know when a new issue lands.</p>
          <SenderSignupForm height={720} />
        </div>
      </section>

      <div className="site-footer">
        <div className="wrap foot">
          <div>
            <div className="foot-brand">
              <img src="/home/logo.webp" alt="CONington dragon knight logo" />
              <h2>See you in Covington</h2>
            </div>
            <p>
              CONington 2027 | October 8-10, 2027 | Covington, KY. Help us hit $5,000 and pass it before the Kickstarter ends November 7, 2026.
            </p>
            <ExternalLink className="btn-ks" href={KICKSTARTER_URL}>
              Back CONington 2027 on Kickstarter
            </ExternalLink>
          </div>
          <nav aria-label="Social">
            <ul className="social">
              <li>
                <ExternalLink href={FACEBOOK_URL}>Facebook</ExternalLink>
              </li>
              <li>
                <ExternalLink href={INSTAGRAM_URL}>Instagram</ExternalLink>
              </li>
              <li>
                <ExternalLink href={DISCORD_URL}>Discord</ExternalLink>
              </li>
            </ul>
          </nav>
          <div className="fineprint">
            <div className="fine-links">
              <a href="#top">&#8593; Back to Top</a>
              <a href="mailto:shaunsmith@conington.org">Get in touch: shaunsmith@conington.org</a>
            </div>
            <div className="fine-meta">
              <span>&copy; 2026 CONington, LLC</span>
              <span>Indie Tabletop Gaming Convention | Covington, KY</span>
            </div>
          </div>
        </div>
      </div>
      <HomeInteractions />
    </div>
  );
}
