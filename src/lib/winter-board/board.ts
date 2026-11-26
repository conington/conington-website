/**
 * The Christmas board. A candy-cane path in three rows with two forks.
 * At each fork a player picks the short icy shortcut (more slides) or
 * the long cozy path (more gifts). Candy-cane ladders move you forward,
 * icy slides move you back, and you need 3 gifts to enter the North Pole.
 * Grinch squares let you steal a gift from another player.
 *
 * Every square is listed in the rows below, one word per square, so a rule
 * tweak is a one-line change here. Three rows of 11 plus the forks: 51 squares,
 * 38 on the shortest walk (shortened so 12 players finish inside 30 minutes). Coordinates are in a 2000 x 1000 drawing.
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
  { q: "Why did the gift come to the meeting?", a: "It wanted to be present.", fakes: ["It heard there would be cake.", "It had a question about the budget."] },
  { q: "Why is hot chocolate always so relaxed?", a: "It knows how to marshmallow out.", fakes: ["It takes long warm baths.", "It never checks the news."] },
  { q: "Why did the Christmas tree visit the barber?", a: "It wanted a trim before the party.", fakes: ["Its branches were getting itchy.", "It had a big date with a wreath."] },
  { q: "Why did the snowflake say no to the party?", a: "It already had a flurry of plans.", fakes: ["It was too tired from falling.", "Its mom said it was too cold."] },
  { q: "Who won the scarf race?", a: "Nobody knows. It was neck and neck.", fakes: ["The scarf with the most stripes.", "The one with the longest legs."] },
  { q: "Why did the elf sleep in the fireplace?", a: "He wanted to sleep like a log.", fakes: ["It was the warmest spot in the house.", "Santa took his bed."] },
  { q: "Why are mittens such good friends?", a: "They always go hand in hand.", fakes: ["They are both a little fuzzy.", "They hate being left alone."] },
  { q: "Why did the string lights fail the quiz?", a: "They were not the brightest.", fakes: ["They forgot to study.", "They kept blinking at the answers."] },
  { q: "Why did the snowman get a job at the bank?", a: "He was great at freezing accounts.", fakes: ["He wanted to work indoors.", "He liked counting snowballs."] },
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

/** Squares in each of the three long rows, fork or finish included. */
export const ROW_LEN = 11;
const LAST = ROW_LEN - 1;
export const FORK_A_KEY = `r1-${LAST}`;
export const FORK_B_KEY = `r2-${LAST}`;

function row(prefix: string, kinds: string): Row {
  // "kind" or "kind>target" per square, separated by spaces.
  return kinds
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const [kind, to] = word.split(">");
      return { key: `${prefix}-${i}`, kind: kind as SpaceKind, ...(to ? { to } : {}) };
    });
}

// Row 1 runs left to right along the top.
const ROW1 = row("r1", "start joke gift gift ladder>r1-7 joke grinch joke ladder>r2-3 gift fork");
// Fork A, right side. Icy is 3 squares straight down. Cozy is 6 squares around.
const ICY_A = row("ia", "slide>r1-7 joke joke");
const COZY_A = row("ca", "gift grinch gift joke joke joke");
// Row 2 runs right to left through the middle.
const ROW2 = row("r2", "joke gift gift joke gift grinch joke ladder>r3-3 gift joke fork");
// Fork B, left side.
const ICY_B = row("ib", "slide>r2-5 joke joke");
const COZY_B = row("cb", "gift joke gift grinch gift joke");
// Row 3 runs left to right along the bottom to the North Pole.
const ROW3 = row("r3", "joke gift joke grinch joke gift gift joke joke gift finish");

/** Arriving at the North Pole without enough gifts sends you back here. */
export const LOOP_BACK_KEY = FORK_B_KEY;

export const VIEW_W = 2000;
export const VIEW_H = 1000;
const TOP = 110;
const MID = 500;
const BOTTOM = 890;
const LEFT = 272;
// Wider steps keep the shorter rows spanning the same drawing.
const STEP = 146;
const RIGHT = LEFT + STEP * LAST;
const ARC_RX = 222;
const ARC_RY = 195;

function arc(cx: number, cy: number, side: 1 | -1, count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (-90 + (180 / (count + 1)) * (index + 1)) * (Math.PI / 180);
    return { x: Math.round(cx + side * ARC_RX * Math.cos(angle)), y: Math.round(cy + ARC_RY * Math.sin(angle)) };
  });
}

function drop(x: number, y0: number, y1: number, count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => ({ x, y: Math.round(y0 + ((y1 - y0) * (i + 1)) / (count + 1)) }));
}

function build(): Space[] {
  const placed: { row: Row; points: { x: number; y: number }[]; branch: Route | null }[] = [
    { row: ROW1, points: ROW1.map((_, i) => ({ x: LEFT + STEP * i, y: TOP })), branch: null },
    { row: ICY_A, points: drop(RIGHT, TOP, MID, ICY_A.length), branch: "icy" },
    { row: COZY_A, points: arc(RIGHT, (TOP + MID) / 2, 1, COZY_A.length), branch: "cozy" },
    { row: ROW2, points: ROW2.map((_, i) => ({ x: LEFT + STEP * (LAST - i), y: MID })), branch: null },
    { row: ICY_B, points: drop(LEFT, MID, BOTTOM, ICY_B.length), branch: "icy" },
    { row: COZY_B, points: arc(LEFT, (MID + BOTTOM) / 2, -1, COZY_B.length), branch: "cozy" },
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
  spaces[at(FORK_A_KEY)].next = [at("ia-0"), at("ca-0")];
  spaces[at(FORK_B_KEY)].next = [at("ib-0"), at("cb-0")];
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
  "One roll a turn: click Roll and your tree moves that many squares. You have 20 seconds, or the board rolls for you.",
  "Candy canes boost you up. Icy slides send you down. At a fork, pick icy (short) or cozy (long). Watch out for the mischievous elf!",
  "Land on a Grinch to steal a gift. Land on another player's tree to bump it back 3. Every 3rd joke, guess the punchline to move 1.",
  "Get 3 gifts to enter the North Pole and win, or loop back. When time runs out, everyone gets one last turn, then the player with the most gifts wins.",
];

/** Squares a Grinch may not sit next to. Gifts and jokes are fine neighbors. */
export const SPECIAL_KINDS: readonly SpaceKind[] = ["start", "ladder", "slide", "fork", "finish", "grinch"];

/** Squares that lead into each square, the reverse of `next`. */
export function previousOf(index: number): number[] {
  return SPACES.filter((space) => space.next.includes(index)).map((space) => space.index);
}

/**
 * Checks the board layout and returns a list of problems (empty when fine).
 * Grinch squares: about 4 per 41 squares, never next to another special square on the path.
 * Ladders and slides never sit next to each other.
 * Ladders and slides must land on a plain joke square or a Grinch.
 */
export function validateBoard(spaces: readonly Space[] = SPACES): string[] {
  const problems: string[] = [];
  const grinches = spaces.filter((space) => space.kind === "grinch");
  // About 4 on a 41-square board, scaled to the board's size.
  const aim = Math.round((spaces.length * 4) / 41);
  if (Math.abs(grinches.length - aim) > 1) problems.push(`expected about ${aim} Grinch squares, found ${grinches.length}`);
  const movers: SpaceKind[] = ["ladder", "slide"];
  for (const space of spaces) {
    if (!movers.includes(space.kind)) continue;
    for (const i of space.next) {
      if (movers.includes(spaces[i].kind)) problems.push(`${space.key} sits next to ${spaces[i].kind} ${spaces[i].key}`);
    }
  }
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
  icyA: [FORK_A_KEY, ...ICY_A.map((entry) => entry.key), "r2-0"],
  cozyA: [FORK_A_KEY, ...COZY_A.map((entry) => entry.key), "r2-0"],
  row2: ROW2.map((entry) => entry.key),
  icyB: [FORK_B_KEY, ...ICY_B.map((entry) => entry.key), "r3-0"],
  cozyB: [FORK_B_KEY, ...COZY_B.map((entry) => entry.key), "r3-0"],
  row3: ROW3.map((entry) => entry.key),
};
