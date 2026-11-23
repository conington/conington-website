/**
 * The Christmas board. A candy-cane path in three rows with two forks.
 * At each fork a player picks the short icy shortcut (more slides) or
 * the long cozy path (more gifts). Candy-cane ladders move you forward,
 * icy slides move you back, and you need 3 gifts to enter the North Pole.
 * Grinch squares let you steal a gift from another player.
 *
 * Every square is listed in ROWS below by name, so a rule tweak is a
 * one-line change here. Coordinates are in a 1600 x 1000 drawing.
 */

export type SpaceKind = "start" | "joke" | "gift" | "ladder" | "slide" | "fork" | "finish" | "grinch";

export type Route = "icy" | "cozy";

export type Space = {
  index: number;
  key: string;
  kind: SpaceKind;
  x: number;
  y: number;
  /** One next square, or [icy, cozy] at a fork. Empty at the finish. */
  next: number[];
  /** Where a ladder or slide sends you. */
  to: number | null;
  /** Which branch this square sits on, if any. */
  branch: Route | null;
};

/** `fakes` are the two wrong punchlines shown next to the real one in the punchline guess. */
export type Joke = { q: string; a: string; fakes: readonly [string, string] };

export const GIFTS_TO_FINISH = 3;

/** Fresh, clean, work-friendly Christmas dad jokes. No emojis. Each joke square landing tells the next one. */
export const JOKES: readonly Joke[] = [
  { q: "Why do elves love office life?", a: "All their meetings are short.", fakes: ["Their desks are made of candy.", "Santa pays them in cookies."] },
  { q: "Why did the reindeer ace the test?", a: "He knew all the antlers.", fakes: ["He studied with a red nose lamp.", "He copied off Rudolph."] },
  { q: "Why did Santa hire one more reindeer?", a: "To help with all the deer-dlines.", fakes: ["The sleigh needed a new radio.", "Dasher wanted a day off."] },
  { q: "Why did the snowman leave the meeting early?", a: "He felt a meltdown coming.", fakes: ["Someone turned up the heater.", "He had a carrot appointment."] },
  { q: "Why is the North Pole a great place to work?", a: "The whole team is so chill.", fakes: ["The free cocoa never runs out.", "Nobody ever checks email."] },
  { q: "Why did the gift come to the meeting?", a: "It wanted to be present.", fakes: ["It heard there would be cake.", "It was all wrapped up in work."] },
  { q: "Why is hot chocolate always so relaxed?", a: "It knows how to marshmallow out.", fakes: ["It takes long warm baths.", "It never checks the news."] },
  { q: "Why did the Christmas tree visit the barber?", a: "It wanted a trim before the party.", fakes: ["Its branches were getting itchy.", "It had a big date with a wreath."] },
  { q: "Why did the snowflake say no to the party?", a: "It already had a flurry of plans.", fakes: ["It was too tired from falling.", "Its mom said it was too cold."] },
  { q: "Who won the scarf race?", a: "Nobody knows. It was neck and neck.", fakes: ["The scarf with the most stripes.", "The one who tied first."] },
  { q: "Why did the elf sleep in the fireplace?", a: "He wanted to sleep like a log.", fakes: ["It was the warmest spot in the house.", "Santa took his bed."] },
  { q: "Why are mittens such good friends?", a: "They always go hand in hand.", fakes: ["They are both a little fuzzy.", "They hate being left alone."] },
  { q: "Why did the string lights fail the quiz?", a: "They were not the brightest.", fakes: ["They forgot to study.", "They kept blinking at the answers."] },
  { q: "Why did the snowman get a job at the bank?", a: "He was great at freezing accounts.", fakes: ["He wanted a cold, hard job.", "He liked counting snowballs."] },
  { q: "Why was the gingerbread man so calm at work?", a: "He never crumbled under pressure.", fakes: ["He drank a lot of eggnog.", "He worked from home."] },
  { q: "Why did the ornament get a promotion?", a: "It always knew how to hang in there.", fakes: ["It was the shiniest one on the team.", "It never fell off the tree."] },
  { q: "What did the gift say to the wrapping paper?", a: "Thanks for always having me covered.", fakes: ["You are my best friend, paper.", "Please stop making that noise."] },
  { q: "Why did the candy cane get the job?", a: "It had a hook for every problem.", fakes: ["It was the sweetest one there.", "It came with great stripes."] },
  { q: "How do penguins send holiday cards?", a: "By ice mail.", fakes: ["They waddle to the post office.", "They slide them under the igloo door."] },
  { q: "Why was the sled in such a good mood?", a: "It was on a roll, all downhill.", fakes: ["It had a brand new paint job.", "It got a snow day."] },
  { q: "Why did the snowman bring a calendar?", a: "To see how many days he had left to chill.", fakes: ["He wanted to plan a vacation.", "He kept forgetting his birthday."] },
  { q: "What do you call a lazy reindeer?", a: "A slow-dolph.", fakes: ["A reindeer on a couch.", "Santa's least favorite helper."] },
  { q: "Why did the cookie sit by the window?", a: "It wanted to see the sprinkles fall.", fakes: ["It was waiting for the milk.", "It wanted a tan."] },
  { q: "Why are Christmas trees bad at sewing?", a: "They always drop their needles.", fakes: ["Their branches are too short.", "They cannot find the thread."] },
];

type Row = { key: string; kind: SpaceKind; to?: string }[];

// Row 1 runs left to right along the top.
const ROW1: Row = [
  { key: "r1-0", kind: "start" },
  { key: "r1-1", kind: "joke" },
  { key: "r1-2", kind: "gift" },
  { key: "r1-3", kind: "ladder", to: "r2-5" },
  { key: "r1-4", kind: "joke" },
  { key: "r1-5", kind: "gift" },
  { key: "r1-6", kind: "grinch" },
  { key: "r1-7", kind: "joke" },
  { key: "r1-8", kind: "fork" },
];
// Fork A, right side. Icy is 2 squares straight down. Cozy is 5 squares around.
const ICY_A: Row = [
  { key: "ia-0", kind: "slide", to: "r1-4" },
  { key: "ia-1", kind: "joke" },
];
const COZY_A: Row = [
  { key: "ca-0", kind: "gift" },
  { key: "ca-1", kind: "grinch" },
  { key: "ca-2", kind: "gift" },
  { key: "ca-3", kind: "gift" },
  { key: "ca-4", kind: "joke" },
];
// Row 2 runs right to left through the middle.
const ROW2: Row = [
  { key: "r2-0", kind: "joke" },
  { key: "r2-1", kind: "gift" },
  { key: "r2-2", kind: "slide", to: "r1-6" },
  { key: "r2-3", kind: "gift" },
  { key: "r2-4", kind: "joke" },
  { key: "r2-5", kind: "joke" },
  { key: "r2-6", kind: "ladder", to: "r3-2" },
  { key: "r2-7", kind: "joke" },
  { key: "r2-8", kind: "fork" },
];
// Fork B, left side.
const ICY_B: Row = [
  { key: "ib-0", kind: "slide", to: "r2-5" },
  { key: "ib-1", kind: "joke" },
];
const COZY_B: Row = [
  { key: "cb-0", kind: "gift" },
  { key: "cb-1", kind: "grinch" },
  { key: "cb-2", kind: "gift" },
  { key: "cb-3", kind: "joke" },
  { key: "cb-4", kind: "gift" },
];
// Row 3 runs left to right along the bottom to the North Pole.
const ROW3: Row = [
  { key: "r3-0", kind: "joke" },
  { key: "r3-1", kind: "gift" },
  { key: "r3-2", kind: "grinch" },
  { key: "r3-3", kind: "gift" },
  { key: "r3-4", kind: "slide", to: "r2-4" },
  { key: "r3-5", kind: "joke" },
  { key: "r3-6", kind: "gift" },
  { key: "r3-7", kind: "slide", to: "r3-5" },
  { key: "r3-8", kind: "finish" },
];

/** Arriving at the North Pole without enough gifts sends you back here. */
export const LOOP_BACK_KEY = "r2-8";

const TOP = 110;
const MID = 500;
const BOTTOM = 890;
const LEFT = 260;
const STEP = 135;

function arc(cx: number, cy: number, radius: number, side: 1 | -1, count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (-90 + (180 / (count + 1)) * (index + 1)) * (Math.PI / 180);
    return { x: Math.round(cx + side * radius * Math.cos(angle)), y: Math.round(cy + radius * Math.sin(angle)) };
  });
}

function build(): Space[] {
  const placed: { row: Row; points: { x: number; y: number }[]; branch: Route | null }[] = [
    { row: ROW1, points: ROW1.map((_, i) => ({ x: LEFT + STEP * i, y: TOP })), branch: null },
    { row: ICY_A, points: [{ x: LEFT + STEP * 8, y: 240 }, { x: LEFT + STEP * 8, y: 370 }], branch: "icy" },
    { row: COZY_A, points: arc(LEFT + STEP * 8, (TOP + MID) / 2, 195, 1, COZY_A.length), branch: "cozy" },
    { row: ROW2, points: ROW2.map((_, i) => ({ x: LEFT + STEP * (8 - i), y: MID })), branch: null },
    { row: ICY_B, points: [{ x: LEFT, y: 630 }, { x: LEFT, y: 760 }], branch: "icy" },
    { row: COZY_B, points: arc(LEFT, (MID + BOTTOM) / 2, 195, -1, COZY_B.length), branch: "cozy" },
    { row: ROW3, points: ROW3.map((_, i) => ({ x: LEFT + STEP * i, y: BOTTOM })), branch: null },
  ];
  const spaces: Space[] = [];
  for (const group of placed) {
    group.row.forEach((entry, i) => {
      spaces.push({
        index: spaces.length,
        key: entry.key,
        kind: entry.kind,
        x: group.points[i].x,
        y: group.points[i].y,
        next: [],
        to: null,
        branch: group.branch,
      });
    });
  }
  const at = (key: string) => {
    const found = spaces.find((space) => space.key === key);
    if (!found) throw new Error(`No square called ${key}`);
    return found.index;
  };
  const chain = (row: Row, after: string | null) => {
    row.forEach((entry, i) => {
      const nextKey = row[i + 1]?.key ?? after;
      if (nextKey) spaces[at(entry.key)].next = [at(nextKey)];
    });
  };
  chain(ROW1, null);
  chain(ICY_A, "r2-0");
  chain(COZY_A, "r2-0");
  chain(ROW2, null);
  chain(ICY_B, "r3-0");
  chain(COZY_B, "r3-0");
  chain(ROW3, null);
  spaces[at("r1-8")].next = [at("ia-0"), at("ca-0")];
  spaces[at("r2-8")].next = [at("ib-0"), at("cb-0")];
  for (const row of [ROW1, ICY_A, COZY_A, ROW2, ICY_B, COZY_B, ROW3]) {
    for (const entry of row) if (entry.to) spaces[at(entry.key)].to = at(entry.to);
  }
  return spaces;
}

export const SPACES: readonly Space[] = build();

export const START = 0;
export const FINISH = SPACES.findIndex((space) => space.kind === "finish");
export const LOOP_BACK = SPACES.findIndex((space) => space.key === LOOP_BACK_KEY);

/** Fewest squares from each square to the North Pole (ladders and slides not counted). */
export const STEPS_TO_FINISH: readonly number[] = (() => {
  const dist = SPACES.map(() => Number.POSITIVE_INFINITY);
  dist[FINISH] = 0;
  for (let changed = true; changed; ) {
    changed = false;
    for (const space of SPACES) {
      for (const next of space.next) {
        if (dist[next] + 1 < dist[space.index]) {
          dist[space.index] = dist[next] + 1;
          changed = true;
        }
      }
    }
  }
  return dist;
})();

/** Short plain rules for the board screen. Four lines at most. */
export const RULES: readonly string[] = [
  "You have 20 seconds a turn: roll as often as you like, then click Stop to move your total. A 1 snows you in: no move.",
  "Candy canes boost you up, icy slides send you down. At a fork, pick icy (short) or cozy (long).",
  "Land on a Grinch to steal a gift. Land on a tree to bump it back 3. Every 3rd joke, guess the punchline to move 1.",
  "Get 3 gifts to enter the North Pole and win, or loop back. When time runs out, everyone gets one last turn, then most gifts wins.",
];

/** Squares a Grinch may not sit next to. Gifts and jokes are fine neighbors. */
export const SPECIAL_KINDS: readonly SpaceKind[] = ["start", "ladder", "slide", "fork", "finish", "grinch"];

/** Squares that lead into each square, the reverse of `next`. */
export function previousOf(index: number): number[] {
  return SPACES.filter((space) => space.next.includes(index)).map((space) => space.index);
}

/**
 * Checks the board layout and returns a list of problems (empty when fine).
 * Grinch squares: about 4, never next to another special square on the path.
 * Ladders and slides must land on a plain joke square or a Grinch.
 */
export function validateBoard(spaces: readonly Space[] = SPACES): string[] {
  const problems: string[] = [];
  const grinches = spaces.filter((space) => space.kind === "grinch");
  if (grinches.length < 3 || grinches.length > 5) problems.push(`expected about 4 Grinch squares, found ${grinches.length}`);
  for (const grinch of grinches) {
    const prev = spaces.filter((space) => space.next.includes(grinch.index));
    for (const near of [...prev, ...grinch.next.map((i) => spaces[i])]) {
      if (SPECIAL_KINDS.includes(near.kind)) problems.push(`${grinch.key} sits next to ${near.kind} ${near.key}`);
    }
  }
  for (const space of spaces) {
    if ((space.kind === "ladder" || space.kind === "slide") && space.to == null) problems.push(`${space.key} goes nowhere`);
    if (space.to != null && spaces[space.to].kind !== "joke" && spaces[space.to].kind !== "grinch") {
      problems.push(`${space.key} lands on ${spaces[space.to].kind}`);
    }
    if (space.kind !== "finish" && space.next.length === 0) problems.push(`${space.key} leads nowhere`);
  }
  return problems;
}

/** Order of squares along the main row path, for drawing the candy-cane line. */
export function routeLine(keys: readonly string[]): { x: number; y: number }[] {
  return keys.map((key) => {
    const space = SPACES.find((entry) => entry.key === key);
    if (!space) throw new Error(`No square called ${key}`);
    return { x: space.x, y: space.y };
  });
}

export const ROW_KEYS = {
  row1: ROW1.map((entry) => entry.key),
  icyA: ["r1-8", ...ICY_A.map((entry) => entry.key), "r2-0"],
  cozyA: ["r1-8", ...COZY_A.map((entry) => entry.key), "r2-0"],
  row2: ROW2.map((entry) => entry.key),
  icyB: ["r2-8", ...ICY_B.map((entry) => entry.key), "r3-0"],
  cozyB: ["r2-8", ...COZY_B.map((entry) => entry.key), "r3-0"],
  row3: ROW3.map((entry) => entry.key),
};
