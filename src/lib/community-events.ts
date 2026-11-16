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
  /** "City, ST" for the Gaming Calendar. Falls back to parsing `location`. */
  city?: string;
  /** Venue coordinates, geocoded via OpenStreetMap Nominatim -- drives the
   *  Gaming Calendar's distance filter. */
  lat?: number;
  lng?: number;
  /** Optional promo art shown next to the RSVP form on the Community page. */
  image?: { src: string; alt: string };
  /** Optional small venue/host logo shown beside the title on the Community page. */
  venueLogo?: { src: string; alt: string };
  /** Gaming Calendar price line. Defaults to "Free" when omitted. */
  cost?: string;
  /** Gaming Calendar note. Defaults to the host attribution when omitted. */
  note?: string;
  /** Set false when CONington is playing, not hosting. */
  coningtonHosted?: boolean;
  /** Pink-star spotlight without claiming CONington hosts the event. */
  spotlight?: boolean;
  /** Extra line under the description, e.g. a table sign-up mailto. */
  tableSignup?: { href: string; label: string };
  /** Portrait flyer. Shown on the community card, not the home page. */
  flyer?: { src: string; alt: string; width: number; height: number };
};

export const COMMUNITY_EVENTS: EventItem[] = [
  {
    sortDate: "2026-12-26",
    date: "December 26, 2026",
    time: "3:00pm (doors 2:00pm)",
    title: "Cryptmas Con 2026",
    location: "The Southgate House Revival, 111\u00A0E. 6th St., Newport, KY 41071",
    city: "Newport, KY",
    description:
      "Dungeon synth in your ears. Dice in your hand. Hot chocolate flowing in the gaming tavern. CONington is running TWO games at Cryptmas Con, so grab a ticket, claim a seat, and brave the winter wilds with us. All ages. Live fantasy music and vendors too.",
    externalRegister: {
      href: "https://www.southgatehouse.com/tm-event/cryptmas-con-2026/",
      label: "Tickets & event info",
    },
    tableSignup: {
      href: "mailto:fantasyaudiomagazine@gmail.com",
      label:
        "Table sign-up: email fantasyaudiomagazine@gmail.com with proof of ticket purchase",
    },
    flyer: {
      src: "/events/cryptmas-con-2026-flyer.jpg",
      alt: "Cryptmas Con 2026 flyer: live dungeon synth and fantasy gaming folkmoot, Saturday December 26th, Southgate House Revival, Newport KY. Doors 2pm, music 3pm.",
      width: 849,
      height: 1200,
    },
    cost: "Tickets required",
    note: "CONington is running two games",
    coningtonHosted: false,
    spotlight: true,
  },
];
