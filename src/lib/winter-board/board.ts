/**
 * Sleigh Kart track. One winding snowy road from the start to the North Pole.
 * Distance is counted in squares; screens draw the road smooth and mark only the
 * hazards and presents, so the road stays clean.
 */
export type Joke = { q: string; a: string; fakes: readonly [string, string] };

/** Squares in one lap, drawn on the existing road art. Tuned with simulate.ts for 12 players. */
export const TRACK_LENGTH = 30;
/** How many laps to the Pole. Tuned in simulate.ts so a 12-player game lands near 30 minutes. */
export const LAPS = 3;
/** Tuned in simulate.ts with 4 s cards and items: 3 laps plus a short run, so 12-player games finish around 25-27 minutes. */
export const FINISH = TRACK_LENGTH * LAPS + 4;
/** Room drawn past the Pole so a finisher can sit on the line. */
export const OVERSHOOT = 2;

/** Where a race position is drawn on the one-lap road. */
export function displaySquare(pos: number): number {
  if (pos >= FINISH) return TRACK_LENGTH + Math.min(OVERSHOOT, pos - FINISH);
  const lap = ((pos % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  return lap;
}

export type HazardKind = "ice" | "drift";
export type SquareKind = "present" | "ice" | "drift" | "coal" | "shortcut" | "trap" | "snowball";
/** The road has 3 lanes: 0 is the driver's left, 1 the middle, 2 the right. */
export const LANE_COUNT = 3;
export type Lane = 0 | 1 | 2;
export type Hazard = { at: number; kind: HazardKind; lanes: readonly Lane[] };
export type Present = { at: number; lane: Lane };

/* Hazards and presents are laid out after the road geometry below, since they sit by zone. */

/** The hazard on this square in this lane, if any. Leave out the lane to ask about any lane. */
export function hazardAt(square: number, lane?: number): HazardKind | null {
  const h = HAZARD_AT.get(square);
  if (!h) return null;
  if (lane !== undefined && !h.lanes.includes(lane as Lane)) return null;
  return h.kind;
}

export function isPresent(square: number, lane?: number): boolean {
  const p = PRESENT_AT.get(square);
  return !!p && (lane === undefined || p.lane === lane);
}

/** Checks the track is fair: nothing on the start or the Pole, and no square doing two things. */
export function validateTrack(): string[] {
  const problems: string[] = [];
  const seen = new Map<number, string>();
  for (const s of SQUARE_MIX) {
    if (s.at <= 0 || s.at >= TRACK_LENGTH) problems.push(`${s.kind} at ${s.at} is off the road`);
    const prev = seen.get(s.at);
    if (prev) problems.push(`square ${s.at} is both a ${prev} and a ${s.kind}`);
    seen.set(s.at, s.kind);
  }
  return problems;
}

/** The one rules line on the host screen. */
export const RULE_LINE = "Click Roll on your turn. Presents move you ahead or give you an item. To use an item, click Use before you roll. Dodge ice, snowdrifts, coal, and traps. Watch for the elf thief.";

/* ---------- Drawing the road ---------- */

export const VIEW_W = 1600;
export const VIEW_H = 1180;
export const ROWS = 5;
export const LEFT = 150;
export const RIGHT = 1450;
/** The top row; the sky above it holds the aurora. */
export const TOP = 260;
export const BOTTOM = 1100;
export const ROW_GAP = (BOTTOM - TOP) / (ROWS - 1); // 210: room for scenery between the rows
const RADIUS = ROW_GAP / 2;
export const STRAIGHT = RIGHT - LEFT;
export const TURN = Math.PI * RADIUS;
export const ROAD_PX = ROWS * STRAIGHT + (ROWS - 1) * TURN;
/** Road before the start line, where a crowded starting grid lines up. */
export const START_PAD = 1000; // room for 12 big sleighs, four deep in three lanes, with full names, behind the line
/** Squares drawn on the road in all, the Pole plus room past it. */
const DRAWN = TRACK_LENGTH + OVERSHOOT;

export type Point = { x: number; y: number; /** Road direction in degrees, for tilting the sleigh. */ angle: number };

/** Where along the road a distance in pixels lands. Row 0 is at the bottom and runs left to right. */
export function pointAtPx(px: number): Point {
  let left = Math.max(0, Math.min(ROAD_PX, px));
  for (let row = 0; row < ROWS; row += 1) {
    const y = BOTTOM - row * ROW_GAP;
    const ltr = row % 2 === 0;
    if (left <= STRAIGHT || row === ROWS - 1) {
      const x = ltr ? LEFT + Math.min(left, STRAIGHT) : RIGHT - Math.min(left, STRAIGHT);
      return { x, y, angle: ltr ? 0 : 180 };
    }
    left -= STRAIGHT;
    if (left <= TURN) {
      const t = left / RADIUS;
      const cy = y - RADIUS;
      if (ltr) {
        const x = RIGHT + Math.sin(t) * RADIUS;
        return { x, y: cy + Math.cos(t) * RADIUS, angle: -((t * 180) / Math.PI) };
      }
      const x = LEFT - Math.sin(t) * RADIUS;
      return { x, y: cy + Math.cos(t) * RADIUS, angle: 180 + (t * 180) / Math.PI };
    }
    left -= TURN;
  }
  return { x: RIGHT, y: TOP, angle: 0 };
}

/** The point on the road for a square, fractional squares allowed (for sliding sleighs). */
export function pointAt(square: number): Point {
  return pointAtPx(squareToPx(square));
}

/** Pixels along the road for a square. */
export function squareToPx(square: number): number {
  const s = Math.max(0, Math.min(DRAWN, square));
  return START_PAD + (s / DRAWN) * (ROAD_PX - START_PAD);
}

/** Pixels the road covers per square. */
export const PX_PER_SQUARE = (ROAD_PX - START_PAD) / DRAWN;

/** The road as an SVG path, start to the end of the run-out past the Pole. */
export function roadPath(): string {
  const parts: string[] = [`M ${LEFT} ${BOTTOM}`];
  for (let row = 0; row < ROWS; row += 1) {
    const y = BOTTOM - row * ROW_GAP;
    const ltr = row % 2 === 0;
    parts.push(`L ${ltr ? RIGHT : LEFT} ${y}`);
    if (row < ROWS - 1) {
      const x = ltr ? RIGHT : LEFT;
      parts.push(`A ${RADIUS} ${RADIUS} 0 0 ${ltr ? 0 : 1} ${x} ${y - ROW_GAP}`);
    }
  }
  return parts.join(" ");
}

/* ---------- Zones, hazards and presents ---------- */

/** Pixels along the road back to a (fractional) square. */
function pxToSquare(px: number): number {
  return ((px - START_PAD) / (ROAD_PX - START_PAD)) * DRAWN;
}

/** The road's zones, one per row from the start (the start row is part of the village). */
export type ZoneId = "village" | "lake" | "forest" | "aurora";
export const ZONES: readonly { id: ZoneId; name: string }[] = [
  { id: "village", name: "Gingerbread Village" },
  { id: "lake", name: "Frozen Lake" },
  { id: "forest", name: "Candy Cane Forest" },
  { id: "aurora", name: "Aurora Run" },
];
/** Which zone each row of road belongs to, bottom row first. */
export const ROW_ZONE: readonly ZoneId[] = ["village", "village", "lake", "forest", "aurora"];

/** The square where a row's straight starts and ends. */
export function rowSquares(row: number): [number, number] {
  const start = row * (STRAIGHT + TURN);
  return [pxToSquare(start), pxToSquare(start + STRAIGHT)];
}

/** The zone a square sits in. Bends belong to the row they lead into. */
export function zoneAt(square: number): ZoneId {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (square >= rowSquares(row)[0] - (row > 0 ? (TURN / PX_PER_SQUARE) : 0)) return ROW_ZONE[row];
  }
  return ROW_ZONE[0];
}

/** Hand-placed on the 30-square lap. Effects ignore lanes (there is no steering). */
export const SQUARE_MIX: readonly { at: number; kind: SquareKind }[] = [
  { at: 2, kind: "present" },
  { at: 4, kind: "ice" },
  { at: 5, kind: "trap" },
  { at: 6, kind: "snowball" },
  { at: 7, kind: "drift" },
  { at: 8, kind: "present" },
  { at: 10, kind: "coal" },
  { at: 11, kind: "shortcut" },
  { at: 12, kind: "ice" },
  { at: 13, kind: "snowball" },
  { at: 15, kind: "present" },
  { at: 16, kind: "trap" },
  { at: 17, kind: "drift" },
  { at: 19, kind: "present" },
  { at: 21, kind: "snowball" },
  { at: 22, kind: "ice" },
  { at: 23, kind: "shortcut" },
  { at: 24, kind: "coal" },
  { at: 25, kind: "present" },
  { at: 27, kind: "drift" },
  { at: 28, kind: "present" },
  { at: 29, kind: "trap" },
];

export const HAZARDS: readonly Hazard[] = SQUARE_MIX.filter((s) => s.kind === "ice" || s.kind === "drift").map((s) => ({
  at: s.at,
  kind: s.kind as HazardKind,
  lanes: [1] as const,
}));

export const PRESENTS: readonly Present[] = SQUARE_MIX.filter((s) => s.kind === "present").map((s) => ({ at: s.at, lane: 1 as Lane }));

export const COALS: readonly Present[] = SQUARE_MIX.filter((s) => s.kind === "coal").map((s) => ({ at: s.at, lane: 1 as Lane }));

export const SHORTCUTS: readonly { at: number }[] = SQUARE_MIX.filter((s) => s.kind === "shortcut").map((s) => ({ at: s.at }));

export function isShortcut(square: number): boolean {
  const sq = ((square % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  return SHORTCUTS.some((s) => s.at === sq);
}

export const TRAPS: readonly { at: number }[] = SQUARE_MIX.filter((s) => s.kind === "trap").map((s) => ({ at: s.at }));
export const SNOWBALLS: readonly { at: number; lane: Lane }[] = SQUARE_MIX.filter((s) => s.kind === "snowball").map((s) => ({ at: s.at, lane: 1 as Lane }));

export function isTrap(square: number): boolean {
  const sq = ((square % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  return TRAPS.some((s) => s.at === sq);
}
export function isSnowballSquare(square: number): boolean {
  const sq = ((square % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  return SNOWBALLS.some((s) => s.at === sq);
}

/** Labels for the "What's on the track" strip. Words stay short. */
export const TRACK_KEY: readonly { kind: string; label: string; words: string }[] = [
  { kind: "present", label: "Present", words: "ahead 2 or an item" },
  { kind: "shortcut", label: "Shortcut", words: "ahead 3" },
  { kind: "ice", label: "Ice", words: "slide back 2" },
  { kind: "drift", label: "Snowdrift", words: "skip a turn" },
  { kind: "coal", label: "Coal", words: "back 3" },
  { kind: "trap", label: "Trap", words: "back 2" },
  { kind: "snowball", label: "Snowball", words: "an item to throw" },
  { kind: "elf", label: "Elf thief", words: "swaps you or sends you back 3 spaces." },
  { kind: "finish", label: "Finish line", words: "" },
];

const HAZARD_AT = new Map(HAZARDS.map((h) => [h.at, h]));
const PRESENT_AT = new Map(PRESENTS.map((p) => [p.at, p]));

/** Each zone's stretch of road in pixels. A zone starts where the bend into its row begins. */
export const ZONE_PX: readonly { id: ZoneId; from: number; to: number }[] = [
  { id: "village", from: 0, to: 2 * STRAIGHT + TURN },
  { id: "lake", from: 2 * STRAIGHT + TURN, to: 3 * STRAIGHT + 2 * TURN },
  { id: "forest", from: 3 * STRAIGHT + 2 * TURN, to: 4 * STRAIGHT + 3 * TURN },
  { id: "aurora", from: 4 * STRAIGHT + 3 * TURN, to: ROAD_PX },
];

/** Where each row's straight begins, in road pixels. */
export function rowStartPx(row: number): number {
  return row * (STRAIGHT + TURN);
}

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

/** No player-chosen forks in the dice game; shortcut squares are in SHORTCUTS. */
export const FORKS: readonly number[] = [];
