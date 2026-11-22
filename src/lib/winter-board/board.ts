/**
 * The Christmas board. A candy-cane path in three rows with two forks.
 * At each fork a player picks the short icy shortcut (more slides) or
 * the long cozy path (more gifts). Candy-cane ladders move you forward,
 * icy slides move you back, and you need 3 gifts to enter the North Pole.
 *
 * Every square is listed in ROWS below by name, so a rule tweak is a
 * one-line change here. Coordinates are in a 1600 x 1000 drawing.
 */

export type SpaceKind = "start" | "joke" | "gift" | "ladder" | "slide" | "fork" | "finish";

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

export type Joke = { q: string; a: string };

export const GIFTS_TO_FINISH = 3;

/** Fresh, clean, work-friendly Christmas dad jokes. No emojis. Each joke square landing tells the next one. */
export const JOKES: readonly Joke[] = [
  { q: "Why do elves love office life?", a: "All their meetings are short." },
  { q: "Why did the reindeer ace the test?", a: "He knew all the antlers." },
  { q: "Why did Santa hire one more reindeer?", a: "To help with all the deer-dlines." },
  { q: "Why did the snowman leave the meeting early?", a: "He felt a meltdown coming." },
  { q: "Why is the North Pole a great place to work?", a: "The whole team is so chill." },
  { q: "Why did the gift come to the meeting?", a: "It wanted to be present." },
  { q: "Why is hot chocolate always so relaxed?", a: "It knows how to marshmallow out." },
  { q: "Why did the Christmas tree visit the barber?", a: "It wanted a trim before the party." },
  { q: "Why did the snowflake say no to the party?", a: "It already had a flurry of plans." },
  { q: "Who won the scarf race?", a: "Nobody knows. It was neck and neck." },
  { q: "Why did the elf sleep in the fireplace?", a: "He wanted to sleep like a log." },
  { q: "Why are mittens such good friends?", a: "They always go hand in hand." },
  { q: "Why did the string lights fail the quiz?", a: "They were not the brightest." },
  { q: "Why did the snowman get a job at the bank?", a: "He was great at freezing accounts." },
  { q: "Why was the gingerbread man so calm at work?", a: "He never crumbled under pressure." },
  { q: "Why did the ornament get a promotion?", a: "It always knew how to hang in there." },
  { q: "What did the gift say to the wrapping paper?", a: "Thanks for always having me covered." },
  { q: "Why did the candy cane get the job?", a: "It had a hook for every problem." },
  { q: "How do penguins send holiday cards?", a: "By ice mail." },
  { q: "Why was the sled in such a good mood?", a: "It was on a roll, all downhill." },
  { q: "Why did the snowman bring a calendar?", a: "To see how many days he had left to chill." },
  { q: "What do you call a lazy reindeer?", a: "A slow-dolph." },
  { q: "Why did the cookie sit by the window?", a: "It wanted to see the sprinkles fall." },
  { q: "Why are Christmas trees bad at sewing?", a: "They always drop their needles." },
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
  { key: "r1-6", kind: "joke" },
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
  { key: "ca-1", kind: "joke" },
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
  { key: "cb-1", kind: "joke" },
  { key: "cb-2", kind: "gift" },
  { key: "cb-3", kind: "joke" },
  { key: "cb-4", kind: "gift" },
];
// Row 3 runs left to right along the bottom to the North Pole.
const ROW3: Row = [
  { key: "r3-0", kind: "joke" },
  { key: "r3-1", kind: "gift" },
  { key: "r3-2", kind: "joke" },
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

/** Short plain rules for the board screen. */
export const RULES: readonly string[] = [
  "Roll and move. Candy canes climb you up. Icy slides send you down.",
  "At a fork, pick the short icy shortcut or the long cozy path.",
  "Collect 3 gifts to enter the North Pole, or loop back for more.",
];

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
