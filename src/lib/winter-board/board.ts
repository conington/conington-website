/**
 * Sleigh Kart track. One winding snowy road from the start to the North Pole.
 * Distance is counted in squares; screens draw the road smooth and mark only the
 * hazards and presents, so the road stays clean.
 */
export type Joke = { q: string; a: string; fakes: readonly [string, string] };

/** Squares from the start line to the North Pole. Tuned with simulate.ts for 12 players. */
export const TRACK_LENGTH = 205;
/** Room drawn past the North Pole for the final lap, so the winner can sail past the line. */
export const OVERSHOOT = 14;

export type HazardKind = "ice" | "drift";
export type Hazard = { at: number; kind: HazardKind };

/** Gaps between hazards. Varied so the road has a rhythm to read, not a fixed beat. */
const HAZARD_GAPS = [9, 7, 11, 8, 10, 6, 12, 8, 9, 7, 10, 11];
const FIRST_HAZARD = 10;

function buildHazards(): Hazard[] {
  const out: Hazard[] = [];
  let at = FIRST_HAZARD;
  let i = 0;
  while (at < TRACK_LENGTH - 4) {
    out.push({ at, kind: i % 2 === 0 ? "ice" : "drift" });
    at += HAZARD_GAPS[i % HAZARD_GAPS.length];
    i += 1;
  }
  return out;
}

export const HAZARDS: readonly Hazard[] = buildHazards();

/** A present sits halfway along every other gap between hazards. */
function buildPresents(): number[] {
  const out: number[] = [5];
  for (let i = 0; i + 1 < HAZARDS.length; i += 2) {
    const mid = Math.round((HAZARDS[i].at + HAZARDS[i + 1].at) / 2);
    out.push(mid);
  }
  return out.filter((at) => at > 0 && at < TRACK_LENGTH);
}

export const PRESENTS: readonly number[] = buildPresents();

const HAZARD_AT = new Map(HAZARDS.map((h) => [h.at, h.kind]));
const PRESENT_AT = new Set(PRESENTS);

export function hazardAt(square: number): HazardKind | null {
  return HAZARD_AT.get(square) ?? null;
}

export function isPresent(square: number): boolean {
  return PRESENT_AT.has(square);
}

/** Checks the track is fair: nothing on the start or the Pole, no square doing two things, hazards spread out. */
export function validateTrack(): string[] {
  const problems: string[] = [];
  for (const h of HAZARDS) {
    if (h.at <= 3) problems.push(`hazard at ${h.at} is too close to the start`);
    if (h.at >= TRACK_LENGTH) problems.push(`hazard at ${h.at} is on or past the Pole`);
    if (PRESENT_AT.has(h.at)) problems.push(`square ${h.at} is both a hazard and a present`);
  }
  for (let i = 1; i < HAZARDS.length; i += 1) {
    if (HAZARDS[i].at - HAZARDS[i - 1].at < 5) problems.push(`hazards at ${HAZARDS[i - 1].at} and ${HAZARDS[i].at} are too close`);
  }
  for (const p of PRESENTS) if (p <= 0 || p >= TRACK_LENGTH) problems.push(`present at ${p} is off the road`);
  return problems;
}

/** The one rules line on the host screen. */
export const RULE_LINE = "Pick your speed. Fast is far, but ice spins you out. Grab presents for tricks.";

/* ---------- Drawing the road ---------- */

export const VIEW_W = 1600;
export const VIEW_H = 860;
export const ROWS = 5;
const LEFT = 150;
const RIGHT = 1450;
const TOP = 150;
const BOTTOM = 770;
const ROW_GAP = (BOTTOM - TOP) / (ROWS - 1);
const RADIUS = ROW_GAP / 2;
const STRAIGHT = RIGHT - LEFT;
const TURN = Math.PI * RADIUS;
export const ROAD_PX = ROWS * STRAIGHT + (ROWS - 1) * TURN;
/** Road before the start line, where a crowded starting grid lines up. */
export const START_PAD = 560; // room for 12 sleighs, three deep in four lanes, with names, behind the line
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
