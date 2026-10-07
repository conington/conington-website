// CONington's own year-round "Community" events -- shared between the
// Community Events page (src/app/community-events/page.tsx) and the Gaming
// Calendar (src/app/gaming-calendar/page.tsx), which surfaces these
// CONington-hosted dates alongside everything else and prioritizes them.

export type EventItem = {
  sortDate: string; // ISO yyyy-mm-dd, for grouping/sorting only -- never displayed.
  date: string;
  time: string;
  title: string;
  location: string;
  description: string;
  rsvpEventKey?: string;
  externalRegister?: { href: string; label: string };
  /** Set only when CONington is a participant, not the host -- e.g. an
   *  invite to someone else's community event. Overrides the default
   *  "Hosted by CONington Community" attribution on the Gaming Calendar. */
  hostedBy?: string;
  /** Venue coordinates, geocoded via OpenStreetMap Nominatim -- drives the
   *  Gaming Calendar's distance filter. */
  lat?: number;
  lng?: number;
  /** Optional promo art shown next to the RSVP form on the Community page. */
  image?: { src: string; alt: string };
  /** Optional small venue/host logo shown beside the title on the Community page. */
  venueLogo?: { src: string; alt: string };
};

export const COMMUNITY_EVENTS: EventItem[] = [
  {
    sortDate: "2026-10-08",
    date: "October 8, 2026",
    time: "6:00pm (doors open 5:45)",
    title: "Stories Without a Script: Writing TTRPG Adventures",
    location:
      "Baker-Hunt Art & Cultural Center, 620 Greenup St, Covington, KY 41011",
    description:
      "Writing a TTRPG adventure is very different from writing a short story or novel. Join Steve Smith of CONington as he explores the components of adventures that encourage engagement, player choice, and collaboration while avoiding common pitfalls that can drain the fun from a game. No gaming experience required. Free community workshop, led by Steve Smith, CONington. Registration required — seating is limited. Made possible by the R.C. Durr Foundation.",
    externalRegister: {
      href: "https://www.bakerhunt.org/events/creativewritingworkshop_ttrpg/",
      label: "Register on Baker Hunt's site",
    },
    lat: 39.084660,
    lng: -84.506753,
    image: {
      src: "/community-events/stories-without-a-script.png",
      alt: "Baker Hunt presents A Creative Writing Workshop -- Write your next adventure, Stories Without a Script: Writing TTRPG Adventures flyer",
    },
  },
  {
    sortDate: "2026-10-21",
    date: "October 21, 2026",
    time: "6–10pm",
    title: "Vaesen: The Silver of the Sea",
    location: "Dice on Draft, 20 E 5th St, Covington, KY 41011",
    description:
      "Theme: Nordic mystery, horror, and dark folklore · System: Year Zero Engine, Vaesen (19th century Sweden) · Cost: Always free. Join us for our October CONington in the Community event at another amazing local business. Dice on Draft is hosting CONington for a night of Nordic horror in Free League's 19th century Swedish horror setting... Vaesen. Face dark folklore, solve a coastal mystery, and save a troubled village. The investigators receive a desperate letter from Father Oscar Uddgren, whose mentor Vicar Hedquist is dead. Oscar suspects foul play and points his finger at the island's godless ruling family, known for their ruthless business tactics. Investigators will travel to the dark and distant archipelago to uncover the truth behind Vicar Hedquist's death.",
    rsvpEventKey: "TTRPG: Horror Themed",
    lat: 39.086011,
    lng: -84.510143,
    image: {
      src: "/community-events/vaesen.jpg",
      alt: "Vaesen: Nordic Horror Roleplaying rulebook cover by Free League",
    },
    venueLogo: {
      src: "/community-events/dice-on-draft-logo.webp",
      alt: "Dice on Draft logo",
    },
  },
  {
    sortDate: "2026-11-15",
    date: "November 15, 2026",
    time: "12–4pm",
    title: "The Hollow Season",
    location: "Fei House, 640 Main St, Covington, KY 41011",
    description:
      "Early colonial Virginia. Beyond the settled coast, a small mountain community has been cut off for months. The crops have failed, the game has disappeared, and hunger has settled over the valley like a curse. Something is moving through the wilderness — something gaunt, ancient, and impossible to kill by ordinary means. Iron and gunshot can wound it, but the settlement exhausted its ammunition long ago. Survival may depend on an alliance with the Native people who know the mountains, understand the threat, and have every reason to distrust the colonists asking for their help. An American Gothic one-shot about famine, desperation, and the cost of deciding who counts as human when there is not enough to go around.",
    rsvpEventKey: "TTRPG: The Hollow Season",
    lat: 39.082888,
    lng: -84.517311,
    image: {
      src: "/community-events/legend-in-the-mist.jpg",
      alt: "Legend in the Mist: The Rustic Fantasy Role-Playing Game, Core Book cover",
    },
    venueLogo: {
      src: "/community-events/fei-house-logo.jpg",
      alt: "Fei House logo",
    },
  },
];
