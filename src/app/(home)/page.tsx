import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { HeroStatusCard } from "@/components/home/HeroStatusCard";
import { HomeInteractions } from "@/components/home/HomeInteractions";
import { QuestParty } from "@/components/home/QuestParty";
import { QuestVote } from "@/components/home/QuestVote";
import { PostSignupForm } from "@/components/PostSignupForm";
import { datedEventIsCurrent, easternCalendarDay } from "@/lib/eastern-day";
import { postSignupEnabled } from "@/lib/post-signup";
import { promenadeLaunched } from "@/lib/vendor-launch";

const FACEBOOK_URL = "https://www.facebook.com/CONingtonKY";
const INSTAGRAM_URL = "https://www.instagram.com/coningtoncov/";
const FRONTIER_SCUM_REEL = "https://www.facebook.com/reel/1185054894006775/";
const DOLMENWOOD_REEL = "https://www.facebook.com/reel/1944446343188513/";
const DARKSPACE_REEL = "https://www.facebook.com/reel/4458793867597421/";
const SAVAGE_WORLDS_REEL = "https://www.facebook.com/reel/1126353820013495/";
const SAVAGE_WORLDS_URL = "https://peginc.com/savage-settings/savage-worlds/";
const VAESEN_REEL = "https://www.facebook.com/reel/1521336579819297/";
const VAESEN_URL = "https://freeleaguepublishing.com/games/vaesen/";
const RAGNABORG_REEL = "https://www.facebook.com/reel/2103370546940475/";
const RAGNABORG_URL = "https://www.brokenbraingames.com";
const PIRATE_BORG_REEL = "https://www.facebook.com/reel/1159093443339841/";
const PIRATE_BORG_URL = "https://www.limithron.com/pirateborg";
const VAST_GRIMM_REEL = "https://www.facebook.com/reel/944933168344345/";
const CASTLES_REEL = "https://www.facebook.com/reel/1123735260416426/";
const CREATURE_CURATION_URL = "https://creaturecuration.com/";
const TROLL_LORD_URL = "https://trolllord.com/";
const DISCORD_URL = "https://discord.gg/6R25Yua66";
const COMMUNITY_EVENTS_HREF = "/community-events";
const CRYPTMAS_URL = "https://www.southgatehouse.com/tm-event/cryptmas-con-2026/";
const CRYPTMAS_END = "2026-12-26";

const FRONTIER_SCUM_PLUGIN = `https://www.facebook.com/plugins/video.php?height=476&href=${encodeURIComponent(FRONTIER_SCUM_REEL)}&show_text=false&width=267&t=0`;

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
    end: CRYPTMAS_END,
    city: "Newport, KY",
    date: "Dec 26, 2026",
    title: "Cryptmas Con 2026",
    star: true,
    place: "Newport, KY",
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

// The Eastern date is read on each request. A daily cache would keep a
// finished show on the page until the next rebuild.
export const dynamic = "force-dynamic";
export const revalidate = 0;

function coverLine(events: CalendarEvent[]): string {
  const found: string[] = [];
  let online = false;
  for (const event of events) {
    if (event.city === "online") online = true;
    else if (event.city && !found.includes(event.city)) found.push(event.city);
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

export default async function Home() {
  await connection();
  const today = easternCalendarDay();
  const vendorAppsOpen = promenadeLaunched();
  const upcoming = CALENDAR.filter((event) => datedEventIsCurrent(event.end, today));

  return (
    <div className="v14-home">
      {vendorAppsOpen ? (
        <aside className="vendor-band" aria-labelledby="vendor-band-h">
          <div className="wrap">
            <svg className="vb-patch" viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <path id="vb-top" d="M29 100a71 71 0 0 1 142 0" />
                <path id="vb-bottom" d="M16 100a84 84 0 0 0 168 0" />
              </defs>
              <circle cx="100" cy="100" r="98" fill="#fdfcf8" />
              <circle cx="100" cy="100" r="92" fill="none" stroke="#0d0d0d" strokeWidth="2" strokeDasharray="6 4" />
              <circle cx="100" cy="100" r="61" fill="none" stroke="#ff3d8b" strokeWidth="5" />
              <text>
                <textPath href="#vb-top" startOffset="50%" textAnchor="middle">
                  CONINGTON
                </textPath>
              </text>
              <text>
                <textPath href="#vb-bottom" startOffset="50%" textAnchor="middle">
                  COVINGTON, KY
                </textPath>
              </text>
              <image href="/home/logo.webp" x="52" y="51" width="96" height="96" />
            </svg>
            <div className="vb-copy">
              <h2 id="vendor-band-h">
                Vendor applications are <span>open</span>
              </h2>
              <p>Makers, artists, and game sellers: Promenade spots will not last. Claim yours before they are gone.</p>
            </div>
            <Link href="/promenade-vendor-application">Apply for a booth</Link>
          </div>
        </aside>
      ) : null}
      <div className="site-header">
        <div className="wrap">
          <div className="hero">
            <div>
              <div className="brand">
                {/* eslint-disable-next-line @next/next/no-img-element */}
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
              <p className="welcome">Where All Are Welcome At Our Tables!</p>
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
              <HeroStatusCard />
              {vendorAppsOpen ? (
                <article className="vendor-card" id="vendor-card">
                  <p className="eyebrow">Vendors</p>
                  <h3>
                    Vendor applications are <span className="epic">live</span>
                  </h3>
                  <p>Makers, designers, and shops: apply for a promenade vendor booth.</p>
                  <Link id="vendor-apply" className="btn-ks dark-shadow" href="/promenade-vendor-application">
                    Apply for a vendor booth
                  </Link>
                </article>
              ) : (
                <article className="vendor-card" id="vendor-card">
                  <p className="eyebrow">Vendors</p>
                  <h3>
                    Promenade vendor applications open <span className="epic">Jan 1</span>
                  </h3>
                  <p>
                    Makers, designers, and shops: about 60 booths on the outdoor Promenade, open to the
                    whole public, Oct 8-10, 2027. $180 a spot. Get the Post and you&apos;ll hear the minute
                    it opens.
                  </p>
                  <Link id="vendor-notify" className="btn-ks dark-shadow" href="/the-conington-post#signup">
                    Get the Post
                  </Link>
                </article>
              )}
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
                {datedEventIsCurrent(CRYPTMAS_END, today) ? (
                <article className="ticket">
                  <Link
                    className="stub"
                    href={COMMUNITY_EVENTS_HREF}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="mo">Dec</span>
                    <span className="day">26</span>
                    <span className="adm">Admit one</span>
                  </Link>
                  <div className="ev-body">
                    <h3>
                      <Link href={COMMUNITY_EVENTS_HREF}>Cryptmas Con 2026</Link>
                    </h3>
                    <p className="meta">Saturday, December 26, 2026 | 3:00pm (doors 2:00pm)</p>
                    <p>{"The Southgate House Revival, 111\u00A0E. 6th St., Newport, KY 41071"}</p>
                    <p>Dungeon synth, dice and hot chocolate. CONington is running two games. All ages. Grab a ticket, claim a seat.</p>
                    <ExternalLink className="rsvp" href={CRYPTMAS_URL}>
                      Tickets
                    </ExternalLink>
                  </div>
                </article>
                ) : null}
              </div>
            </div>
            <div className="cal-fit">
              <aside className="cal" aria-labelledby="cal-h">
                <h3 id="cal-h">Gaming Calendar</h3>
                <p className="cal-cover">{coverLine(upcoming)}</p>
                <ul id="cal-list" data-as-of={today}>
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
            <div className="ft-side ft-side-l" aria-hidden="true">
              <Star className="doodle d-star d-star-a" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
              <Star className="doodle d-star d-star-c" viewBox="0 0 40 40" d={STAR_D} fill="#f2ede2" />
              <Star className="doodle d-star d-star-d" viewBox="0 0 40 40" d={STAR_D} fill="#ea4383" />
              <Star className="doodle d-star d-star-e" viewBox="0 0 40 40" d={STAR_D} fill="#f2ede2" />
            </div>
            <div className="ft-video">
              <div className="video-slot reel" data-video="face-time-latest">
                <div className="reel-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="reel-still"
                    alt="A person holding a Frontier Scum book."
                    width={270}
                    height={480}
                    src="/home/reel-still-frontier-scum.jpg"
                    fetchPriority="high"
                  />
                  <ExternalLink className="reel-fallback" href={FRONTIER_SCUM_REEL}>
                    <span className="play" aria-hidden="true" />
                    <span className="reel-fallback-label">Watch The Face on Facebook</span>
                  </ExternalLink>
                  <iframe
                    src={FRONTIER_SCUM_PLUGIN}
                    width={267}
                    height={476}
                    style={{ border: "none", overflow: "hidden" }}
                    scrolling="no"
                    allowFullScreen
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    title="Face Time, Frontier Scum"
                  />
                </div>
              </div>
              <ExternalLink className="watch-fb" href={FRONTIER_SCUM_REEL}>
                Watch on Facebook
              </ExternalLink>
            </div>
            <div className="ft-notes">
              <h3 id="ft-title">Frontier Scum</h3>
              <div className="ft-prev" id="ft-prev">
                <h3>Previous episodes</h3>
                <ul>
                  <li>
                    <a href={DOLMENWOOD_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Dolmenwood
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                  </li>
                  <li>
                    <a href={DARKSPACE_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Darkspace
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                  </li>
                  <li>
                    <a href={SAVAGE_WORLDS_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Savage Worlds
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                    <a className="ep-who" href={SAVAGE_WORLDS_URL} target="_blank" rel="noopener noreferrer">
                      Pinnacle
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                  <li>
                    <a href={VAESEN_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Vaesen
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                    <a className="ep-who" href={VAESEN_URL} target="_blank" rel="noopener noreferrer">
                      Free League
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                  <li>
                    <a href={RAGNABORG_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        RagnaBorg
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                    <a className="ep-who" href={RAGNABORG_URL} target="_blank" rel="noopener noreferrer">
                      Broken Brain Games
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                  <li>
                    <a href={PIRATE_BORG_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Pirate Borg
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                    <a className="ep-who" href={PIRATE_BORG_URL} target="_blank" rel="noopener noreferrer">
                      Limithron
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                  <li>
                    <a href={VAST_GRIMM_REEL} target="_blank" rel="noopener noreferrer">
                      <span className="ep-title">
                        Vast Grimm
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                    </a>
                    <a className="ep-who" href={CREATURE_CURATION_URL} target="_blank" rel="noopener noreferrer">
                      Creature Curation
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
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

          <div className="pollbox">
            <h3 id="poll-h">Who would you play?</h3>
            <QuestVote />
          </div>
        </div>
      </section>

      <section className="post-signup" aria-labelledby="post-signup-h">
        <div className="wrap post-signup-row">
          <div>
            <h2 id="post-signup-h">Get The CONington Post</h2>
            <p>Drop your email and we&rsquo;ll let you know when a new issue lands.</p>
          </div>
          {postSignupEnabled() ? (
            <PostSignupForm id="home-post-email" layout="strip" />
          ) : (
            <Link className="btn-post" href="/the-conington-post#signup">
              Sign up for the Post
            </Link>
          )}
        </div>
      </section>

      <div className="site-footer">
        <div className="wrap foot">
          <div>
            <div className="foot-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/logo.webp" alt="CONington dragon knight logo" />
              <h2>See you in Covington</h2>
            </div>
            <p className="foot-line">
              <span className="foot-seg">CONington 2027</span>
              <span className="foot-pipe" aria-hidden="true">
                {" "}
                |{" "}
              </span>
              <span className="foot-seg">October 8-10, 2027</span>
              <span className="foot-pipe" aria-hidden="true">
                {" "}
                |{" "}
              </span>
              <span className="foot-seg">Covington, KY.</span>
              <span className="foot-rest">
                {" "}
                Get the con news first:{" "}
                <Link className="foot-post" href="/the-conington-post#signup">
                  join The CONington Post
                </Link>
                .
              </span>
            </p>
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
              <span className="fine-place">
                <span className="foot-seg">Indie Tabletop Gaming Convention</span>{" "}
                <span className="foot-pipe" aria-hidden="true">
                  |
                </span>{" "}
                <br className="fine-break" />
                <span className="foot-seg">Covington, KY</span>
              </span>
            </div>
          </div>
        </div>
      </div>
      <HomeInteractions />
    </div>
  );
}
