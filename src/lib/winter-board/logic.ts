import { COALS, displaySquare, FINISH, hazardAt, HAZARDS, isPresent, isShortcut, isSnowballSquare, isTrap, JOKES, LANE_COUNT, LAPS, PRESENTS, RULE_LINE, SHORTCUTS, TRACK_LENGTH, type Joke, type Lane, type Present } from "./board";
import { assignTree } from "./trees";

/**
 * Sleigh Kart: turns in groups of 3, in join order. Everyone in the current group
 * clicks one Roll button; a 6-sided die moves their sleigh that many spaces.
 * Landing on a present, hazard, shortcut or another sleigh is applied automatically.
 */

export const MAX_NAME_LENGTH = 20;
export const MAX_PLAYERS = 16;
export const GROUP_SIZE = 3;
/** If you haven't rolled by then, the board rolls for you. */
export const AUTO_ROLL_MS = 10_000;
/** Kept name: host overlays and sounds still import it. Equals the auto-roll window. */
export const ROUND_MS = AUTO_ROLL_MS;
export const MOVE_MS = 800;
export const REVEAL_MS = 1_400;
export const SHOW_MS = MOVE_MS + REVEAL_MS;
export const NOTICE_MS = 2_000;
export const DEFAULT_CLOCK_MINUTES = 30;
export const MIN_CLOCK_MINUTES = 5;
export const MAX_CLOCK_MINUTES = 90;
export const PRESENT_BONUS = 2;
export const SHORTCUT_BONUS = 3;
export const ICE_BACK = 2;
export const COAL_BACK = 3;
export const BUMP_BACK = 2;
export const TRAP_BACK = 2;
export const SNOWBALL_HIT = 2;
export const RESULT_HOLD_MS = 6_000;
export const FEED_HOLD_MS = 4_000;
const ELF_EVERY = 3;
const ELF_BACK = 3;

/** "1 space" or "3 spaces": the one unit in every line a player reads. */
export function spaces(n: number): string {
  return `${n} ${n === 1 ? "space" : "spaces"}`;
}

export class BoardError extends Error {
  readonly status: number;
  /** "round": this group's turn is over; the screen should fetch and try again. */
  readonly code?: "round";
  constructor(message: string, status = 400, code?: "round") {
    super(message);
    this.name = "BoardError";
    this.status = status;
    this.code = code;
  }
}

export type PieceRef = { id: string; name: string; tree: string };

export type RevealKind = "win" | "present" | "ice" | "drift" | "coal" | "trap" | "snowball" | "shortcut" | "ram" | "skip" | "time" | "lead" | "final" | "elf" | "joke";
export type RevealCard = { kind: RevealKind; title: string; line: string };
export type RoundResult = RevealCard & {
  round: number;
  at: number;
  moves: { id: string; from: number; to: number; spun?: boolean; boosted?: true; rammed?: true; frozen?: true; route?: "short" | "safe" }[];
  more?: RevealCard[];
};

export function resultCards(result: Pick<RoundResult, "kind" | "title" | "line" | "more">): RevealCard[] {
  return [{ kind: result.kind, title: result.title, line: result.line }, ...(result.more ?? [])];
}

export function showMsFor(result: Pick<RoundResult, "kind" | "title" | "line" | "more">): number {
  const n = resultCards(result).filter((c) => c.title).length;
  return MOVE_MS + REVEAL_MS * Math.max(0, n);
}

export type BoardPlayer = {
  id: string;
  tree: string;
  name: string;
  pos: number;
  lane: Lane;
  joinedAt: number;
  /** Miss this many upcoming rolls (from a snowdrift). */
  skip: number;
  /** Clock time they reached the Pole; still shown, but their group shrinks. */
  finishedAt: number | null;
  lastRoll: number | null;
  snowball: boolean;
  story: string[];
  personal: PersonalResult | null;
};

export type PersonalResult = { title: string; line: string; at: number; rolled?: boolean };
export type FeedItem = { at: number; text: string; tree: string; name: string; kind: RevealKind; actorId: string; targetIds: string[] };

export type BoardState = {
  v: 5;
  revision: number;
  phase: "lobby" | "roll" | "won" | "pick" | "show" | "elf";
  players: BoardPlayer[];
  /** Fixed groups from join order at Start, ids only. Empty slots shrink as people finish. */
  groups: string[][];
  groupIndex: number;
  round: number;
  /** Die results (1-6) this group turn, or 0 if this player is sitting the turn out. */
  rolls: Record<string, number>;
  autoRollAt: number | null;
  showUntil: number | null;
  result: RoundResult | null;
  winnerId: string | null;
  endReason: "pole" | "time" | null;
  clockMinutes: number;
  clockStart: number | null;
  epoch: number;
  seq: number;
  notice?: { title: string; line: string; until: number } | null;
  jokeDeck: number[];
  joke: Joke | null;
  feed: FeedItem[];
};

export function freshBoard(): BoardState {
  return {
    v: 5,
    revision: 0,
    phase: "lobby",
    players: [],
    groups: [],
    groupIndex: 0,
    round: 0,
    rolls: {},
    autoRollAt: null,
    showUntil: null,
    result: null,
    winnerId: null,
    endReason: null,
    clockMinutes: DEFAULT_CLOCK_MINUTES,
    clockStart: null,
    epoch: 0,
    seq: 0,
    notice: null,
    jokeDeck: [],
    joke: null,
    feed: [],
  };
}

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(CONTROL_CHARS, "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

function bump(state: BoardState, patch: Partial<BoardState>): BoardState {
  return { ...state, ...patch, v: 5, revision: state.revision + 1 };
}

function findPlayer(state: BoardState, playerId: string): BoardPlayer {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new BoardError("You're not in the race. Join again.", 404);
  return player;
}

export function splitGroups(ids: string[]): string[][] {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += GROUP_SIZE) groups.push(ids.slice(i, i + GROUP_SIZE));
  return groups;
}

/** Members of a stored group who are still racing. */
export function racingIn(state: BoardState, ids: string[]): BoardPlayer[] {
  return ids
    .map((id) => state.players.find((p) => p.id === id))
    .filter((p): p is BoardPlayer => !!p && p.finishedAt == null);
}

export function currentGroup(state: BoardState): BoardPlayer[] {
  return racingIn(state, state.groups[state.groupIndex] ?? []);
}

export function nextGroup(state: BoardState): BoardPlayer[] {
  const n = state.groups.length;
  if (n === 0) return [];
  // Walk every other group, never the current one, so a single group is not listed as "up next".
  for (let k = 1; k < n; k += 1) {
    const people = racingIn(state, state.groups[(state.groupIndex + k) % n] ?? []);
    if (people.length) return people;
  }
  return [];
}

/** How many groups still have someone racing (for "Everyone rolls each turn" vs "Last group"). */
export function racingGroupCount(state: BoardState): number {
  return state.groups.filter((g) => racingIn(state, g).length > 0).length;
}

export function groupBefore(state: BoardState, playerId: string): BoardPlayer[] {
  const idx = state.groups.findIndex((g) => g.includes(playerId));
  if (idx < 0) return [];
  const n = state.groups.length;
  for (let k = 1; k <= n; k += 1) {
    const people = racingIn(state, state.groups[(idx - k + n) % n] ?? []);
    if (people.length) return people;
  }
  return [];
}

export function nameList(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Finished first (earlier finish wins ties), then farther down the track, then join order. */
export function standings(players: BoardPlayer[]): BoardPlayer[] {
  return [...players].sort((a, b) => {
    if (a.finishedAt != null && b.finishedAt != null) return a.finishedAt - b.finishedAt;
    if (a.finishedAt != null) return -1;
    if (b.finishedAt != null) return 1;
    if (b.pos !== a.pos) return b.pos - a.pos;
    return a.joinedAt - b.joinedAt;
  });
}

export function joinBoard(state: BoardState, input: { playerId: string; name: unknown; tree: unknown }, now: number): BoardState {
  if (state.players.some((entry) => entry.id === input.playerId)) return state;
  if (state.phase !== "lobby") throw new BoardError("The race already started.", 409);
  const name = normalizeName(input.name);
  if (!name) throw new BoardError("Type your name first.");
  if (state.players.length >= MAX_PLAYERS) throw new BoardError("The race is full.", 409);
  const lower = name.toLowerCase();
  if (state.players.some((entry) => entry.name.toLowerCase() === lower)) {
    throw new BoardError("Someone already has that name. Add a letter to make it yours.", 409);
  }
  const tree = assignTree(input.tree, state.players.map((entry) => entry.tree));
  const lane = ([1, 0, 2] as const)[state.players.length % LANE_COUNT];
  const player: BoardPlayer = { id: input.playerId, name, tree, pos: 0, lane, joinedAt: now, skip: 0, finishedAt: null, lastRoll: null, snowball: false, story: [], personal: null };
  return bump(state, { players: [...state.players, player] });
}

export type ActOptions = { random?: () => number; now?: number };

export function startRace(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  if (state.phase !== "lobby") throw new BoardError("The race already started.", 409);
  if (state.players.length === 0) throw new BoardError("Nobody has joined yet.", 409);
  const groups = splitGroups(state.players.map((p) => p.id));
  return startGroup(
    bump(state, { groups, groupIndex: 0, round: 0, rolls: {}, result: null, notice: null, winnerId: null, endReason: null, clockStart: now, jokeDeck: [], joke: null, feed: [] }),
    0,
    now,
    random,
  );
}

function startGroup(state: BoardState, index: number, now: number, random: () => number = Math.random): BoardState {
  const n = state.groups.length;
  if (n === 0) return finishRace(state, now, "pole");
  for (let k = 0; k < n; k += 1) {
    const i = (index + k) % n;
    const people = racingIn(state, state.groups[i] ?? []);
    if (!people.length) continue;
    let players = state.players;
    const rolls: Record<string, number> = {};
    const skipped: BoardPlayer[] = [];
    for (const p of people) {
      if (p.skip > 0) {
        rolls[p.id] = 0;
        skipped.push(p);
        players = players.map((x) => (x.id === p.id ? { ...x, skip: x.skip - 1, lastRoll: 0 } : x));
      }
    }
    const next: BoardState = {
      ...state,
      phase: "roll",
      groupIndex: i,
      round: state.round + 1,
      rolls,
      players,
      autoRollAt: now + AUTO_ROLL_MS,
      showUntil: Object.keys(rolls).length === people.length ? now : null,
    };
    if (skipped.length) {
      const names = nameList(skipped.map((p) => p.name));
      next.result = queueCards(next, now, [{ kind: "skip", title: "SIT OUT", line: `${names} ${skipped.length === 1 ? "sits" : "sit"} this one out.` }], []);
      next.showUntil = now + showMsFor(next.result);
    } else {
      next.result = null;
    }
    next.revision = state.revision + 1;
    next.v = 5;
    const drawn = drawJoke(state.jokeDeck ?? [], random);
    next.jokeDeck = drawn.deck;
    next.joke = drawn.joke;
    if (next.round > 0 && next.round % ELF_EVERY === 0) {
      const stolen = applyElf(next, now, random);
      if (groupDone(stolen, now)) return advanceAfterGroup(stolen, now, random);
      return stolen;
    }
    if (groupDone(next, now)) return advanceAfterGroup(next, now, random);
    return next;
  }
  return finishRace(state, now, state.winnerId ? "pole" : "time");
}

function groupDone(state: BoardState, now: number): boolean {
  const people = currentGroup(state);
  if (!people.length) return true;
  if (!people.every((p) => state.rolls[p.id] != null)) return false;
  return state.showUntil == null || now >= state.showUntil;
}

function someoneFinished(state: BoardState): boolean {
  return state.players.some((p) => p.finishedAt != null);
}

function advanceAfterGroup(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  if (someoneFinished(state) || clockExpired(state, now)) {
    return finishRace(state, now, someoneFinished(state) ? "pole" : "time");
  }
  return startGroup({ ...state, result: null, showUntil: null, notice: null }, state.groupIndex + 1, now, random);
}

export function clockEndsAt(state: BoardState): number | null {
  return state.clockStart != null ? state.clockStart + state.clockMinutes * 60_000 : null;
}

function clockExpired(state: BoardState, now: number): boolean {
  const ends = clockEndsAt(state);
  return ends != null && now >= ends;
}

function poleLine(name: string): string {
  return `${name} reached the North Pole! Merry Christmas!`;
}

function finishRace(state: BoardState, now: number, reason: "pole" | "time"): BoardState {
  const order = standings(state.players);
  const winner = order[0] ?? null;
  const name = winner?.name ?? "The lead sleigh";
  const line = reason === "time"
    ? `Time's up, and ${name} made it the farthest. Merry Christmas!`
    : poleLine(name);
  const result = queueCards({ ...state, result: null, showUntil: null }, now, [{ kind: reason === "time" ? "time" : "win", title: reason === "time" ? "TIME!" : "WINNER!", line }], []);
  return bump(state, {
    phase: "won",
    winnerId: winner?.id ?? null,
    endReason: reason,
    autoRollAt: null,
    showUntil: null,
    result,
  });
}

function queueCards(state: BoardState, now: number, cards: RevealCard[], moves: RoundResult["moves"]): RoundResult {
  const prior = state.result && now < (state.showUntil ?? 0) ? resultCards(state.result).filter((c) => c.title) : [];
  const priorMoves = state.result && now < (state.showUntil ?? 0) ? state.result.moves : [];
  const all = [...prior, ...cards].filter((c) => c.title);
  const first = all[0] ?? { kind: "lead" as const, title: "", line: "" };
  return {
    kind: first.kind,
    title: first.title,
    line: first.line,
    more: all.slice(1),
    round: state.round,
    at: state.result && now < (state.showUntil ?? 0) ? state.result.at : now,
    moves: mergeMoves(priorMoves, moves),
  };
}

function mergeMoves(prior: RoundResult["moves"], next: RoundResult["moves"]): RoundResult["moves"] {
  const out = [...prior];
  for (const m of next) {
    const i = out.findIndex((x) => x.id === m.id);
    if (i >= 0) out[i] = { ...out[i], ...m, from: out[i].from, to: m.to };
    else out.push(m);
  }
  return out;
}

function die(random: () => number): number {
  return 1 + Math.floor(random() * 6);
}

function landSquare(pos: number): number {
  if (pos <= 0 || pos >= FINISH) return 0;
  const sq = pos % TRACK_LENGTH;
  return sq === 0 ? 0 : sq;
}

function applyLanding(pos: number): { pos: number; card: RevealCard | null; skip: boolean; gift?: "snowball" } {
  const sq = landSquare(pos);
  if (!sq) return { pos, card: null, skip: false };
  if (isPresent(sq)) {
    return { pos: Math.min(FINISH, pos + PRESENT_BONUS), card: { kind: "present", title: "PRESENT!", line: `Opened a present. Ahead ${spaces(PRESENT_BONUS)}.` }, skip: false };
  }
  if (isShortcut(sq)) {
    return { pos: Math.min(FINISH, pos + SHORTCUT_BONUS), card: { kind: "shortcut", title: "SHORTCUT!", line: `Took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.` }, skip: false };
  }
  const hazard = hazardAt(sq);
  if (hazard === "ice") {
    return { pos: Math.max(0, pos - ICE_BACK), card: { kind: "ice", title: "ICE!", line: `You slide back ${spaces(ICE_BACK)}.` }, skip: false };
  }
  if (hazard === "drift") {
    return { pos, card: { kind: "drift", title: "SNOWDRIFT!", line: "Stuck in a snowdrift. Skip your next roll." }, skip: true };
  }
  if (COALS.some((c) => c.at === sq)) {
    return { pos: Math.max(0, pos - COAL_BACK), card: { kind: "coal", title: "COAL!", line: `Hit coal. Back ${spaces(COAL_BACK)}.` }, skip: false };
  }
  if (isTrap(sq)) {
    return { pos: Math.max(0, pos - TRAP_BACK), card: { kind: "trap", title: "TRAP!", line: `Hit a trap. Back ${spaces(TRAP_BACK)}.` }, skip: false };
  }
  if (isSnowballSquare(sq)) {
    return { pos, card: { kind: "snowball", title: "SNOWBALL!", line: "Click Throw snowball to hit the sleigh ahead." }, skip: false, gift: "snowball" };
  }
  return { pos, card: null, skip: false };
}

function applyBump(state: BoardState, moverId: string, at: number): { players: BoardPlayer[]; cards: RevealCard[]; moves: RoundResult["moves"] } {
  const victim = state.players.find((p) => p.id !== moverId && p.finishedAt == null && p.pos === at && at > 0 && at < FINISH);
  if (!victim) return { players: state.players, cards: [], moves: [] };
  const to = Math.max(0, victim.pos - BUMP_BACK);
  const players = state.players.map((p) => (p.id === victim.id ? { ...p, pos: to } : p));
  return {
    players,
    cards: [{ kind: "ram", title: "BUMP!", line: `${victim.name} got bumped. Back ${spaces(BUMP_BACK)}.` }],
    moves: [{ id: victim.id, from: victim.pos, to, rammed: true }],
  };
}

function markFinish(player: BoardPlayer, pos: number, now: number): { player: BoardPlayer; card: RevealCard | null } {
  if (pos < FINISH || player.finishedAt != null) return { player: { ...player, pos }, card: null };
  return {
    player: { ...player, pos: FINISH, finishedAt: now },
    card: { kind: "win", title: "FINISHED!", line: poleLine(player.name) },
  };
}


function storyFor(card: RevealCard): string {
  switch (card.kind) {
    case "present":
      return `Opened a present. Ahead ${spaces(PRESENT_BONUS)}.`;
    case "shortcut":
      return `Took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.`;
    case "ice":
      return `You slide back ${spaces(ICE_BACK)}.`;
    case "drift":
      return `Hit a snowdrift. Skipped a turn.`;
    case "coal":
      return `Hit coal. Back ${spaces(COAL_BACK)}.`;
    case "trap":
      return `Hit a trap. Back ${spaces(TRAP_BACK)}.`;
    case "snowball":
      return /hit .+ with a snowball/i.test(card.line) ? `Got hit by a snowball. Back ${spaces(SNOWBALL_HIT)}.` : "Picked up a snowball.";
    case "win":
      return card.line;
    case "ram":
      return `Got bumped. Back ${spaces(BUMP_BACK)}.`;
    case "elf":
    default:
      return /[.!?]$/.test(card.line) ? card.line : `${card.line}.`;
  }
}

function remember(player: BoardPlayer, title: string, line: string, now: number, event?: string): BoardPlayer {
  const story = [...(player.story ?? []), event ?? line].slice(-5);
  return { ...player, story, personal: { title, line, at: now } };
}

function pastStory(player: BoardPlayer, now: number): string[] {
  const all = player.story ?? [];
  const held = visiblePersonal(player, now);
  if (held && held.title === "FINISHED!") return [];
  const past = held ? all.slice(0, -1) : all;
  return past.filter((entry) => !held || (entry !== held.line && entry !== held.title)).slice(-3);
}

function feedItem(player: Pick<BoardPlayer, "id" | "tree" | "name">, text: string, kind: RevealKind, now: number, targets: Array<Pick<BoardPlayer, "id"> | string> = []): FeedItem {
  const targetIds = targets.map((t) => (typeof t === "string" ? t : t.id)).filter((id) => id !== player.id);
  return { at: now, text, tree: player.tree, name: player.name, kind, actorId: player.id, targetIds };
}

/** True when this feed line is about that player (actor or target), by id only. */
export function isFeedAbout(item: FeedItem, playerId: string | null | undefined): boolean {
  if (!playerId) return false;
  if (item.actorId === playerId) return true;
  return (item.targetIds ?? []).includes(playerId);
}

function pushFeed(state: BoardState, items: FeedItem[]): FeedItem[] {
  if (!items.length) return state.feed ?? [];
  return [...(state.feed ?? []), ...items].slice(-20);
}

function clearOnRoll(player: BoardPlayer, now: number): BoardPlayer {
  if (!player.personal) return player;
  if (now >= player.personal.at + RESULT_HOLD_MS) return { ...player, personal: null };
  return { ...player, personal: { ...player.personal, rolled: true } };
}

export function visiblePersonal(player: BoardPlayer, now: number): PersonalResult | null {
  if (!player.personal) return null;
  if (player.personal.rolled && now >= player.personal.at + RESULT_HOLD_MS) return null;
  return player.personal;
}

function drawJoke(deck: number[], random: () => number): { joke: Joke; deck: number[] } {
  let next = deck.slice();
  if (!next.length) {
    next = JOKES.map((_, i) => i);
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = next[i];
      next[i] = next[j] ?? i;
      next[j] = tmp ?? j;
    }
  }
  const i = next.pop() ?? 0;
  return { joke: JOKES[i] ?? JOKES[0], deck: next };
}

function racerAhead(state: BoardState, pos: number, id: string): BoardPlayer | null {
  let best: BoardPlayer | null = null;
  for (const p of state.players) {
    if (p.id === id || p.finishedAt != null) continue;
    if (p.pos > pos && (!best || p.pos < best.pos)) best = p;
  }
  return best;
}

function landingFeed(name: string, card: RevealCard): string {
  switch (card.kind) {
    case "present":
      return `${name} opened a present. Ahead ${spaces(PRESENT_BONUS)}.`;
    case "shortcut":
      return `${name} took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.`;
    case "ice":
      return `${name} hit ice. Back ${spaces(ICE_BACK)}.`;
    case "drift":
      return `${name} hit a snowdrift. Skipped a turn.`;
    case "coal":
      return `${name} hit coal. Back ${spaces(COAL_BACK)}.`;
    case "trap":
      return `${name} hit a trap. Back ${spaces(TRAP_BACK)}.`;
    case "snowball":
      return `${name} picked up a snowball.`;
    case "win":
      return poleLine(name);
    default:
      return `${name}: ${card.line}`;
  }
}

function applyElf(state: BoardState, now: number, random: () => number): BoardState {
  const racers = state.players.filter((p) => p.finishedAt == null);
  if (!racers.length) return state;
  const victim = racers[Math.floor(random() * racers.length)] ?? racers[0];
  const behind = racers.filter((p) => p.id !== victim.id && p.pos < victim.pos).sort((a, b) => b.pos - a.pos)[0];
  const swap = !!behind && random() < 0.5;
  let players = state.players;
  let cards: RevealCard[];
  let moves: RoundResult["moves"];
  let text: string;
  if (swap && behind) {
    const vPos = victim.pos;
    const bPos = behind.pos;
    players = players.map((p) => {
      if (p.id === victim.id) return remember({ ...p, pos: bPos }, "ELF THIEF!", `An elf swapped you with ${behind.name}.`, now, `An elf swapped you with ${behind.name}.`);
      if (p.id === behind.id) return remember({ ...p, pos: vPos }, "ELF THIEF!", `An elf swapped you with ${victim.name}.`, now, `An elf swapped you with ${victim.name}.`);
      return p;
    });
    cards = [{ kind: "elf", title: "ELF THIEF!", line: `An elf stole ${victim.name}'s sleigh and swapped them with ${behind.name}.` }];
    moves = [
      { id: victim.id, from: vPos, to: bPos },
      { id: behind.id, from: bPos, to: vPos },
    ];
    text = `An elf stole ${victim.name}'s sleigh and swapped them with ${behind.name}.`;
  } else {
    const to = Math.max(0, victim.pos - ELF_BACK);
    players = players.map((p) => (p.id === victim.id ? remember({ ...p, pos: to }, "ELF THIEF!", `An elf stole your sleigh. Back ${spaces(ELF_BACK)}.`, now, `An elf stole your sleigh. Back ${spaces(ELF_BACK)}.`) : p));
    cards = [{ kind: "elf", title: "ELF THIEF!", line: `An elf stole ${victim.name}'s sleigh. Back ${spaces(ELF_BACK)}.` }];
    moves = [{ id: victim.id, from: victim.pos, to }];
    text = `An elf stole ${victim.name}'s sleigh. Back ${spaces(ELF_BACK)}.`;
  }
  const result = queueCards({ ...state, players }, now, cards, moves);
  return bump(state, {
    players,
    result,
    showUntil: now + showMsFor(result),
    notice: { title: "ELF THIEF!", line: cards[0].line, until: now + NOTICE_MS },
    feed: pushFeed(state, [feedItem(victim, text, "elf", now, behind && swap ? [behind] : [])]),
  });
}

function throwSnowball(input: BoardState, playerId: string, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const random = options.random ?? Math.random;
  const state = tick(input, now, random);
  if (state.phase !== "roll") throw new BoardError("Hang on, it is not your turn yet.", 409, "round");
  const player = findPlayer(state, playerId);
  if (player.finishedAt != null) throw new BoardError("You already finished.");
  if (!currentGroup(state).some((p) => p.id === playerId)) throw new BoardError("Not your turn yet.", 409, "round");
  if (state.rolls[playerId] != null) throw new BoardError("You already rolled this turn.");
  if (!player.snowball) throw new BoardError("You don't have a snowball.");
  const target = racerAhead(state, player.pos, player.id);
  if (!target) throw new BoardError("Nobody is ahead of you.");
  const to = Math.max(0, target.pos - SNOWBALL_HIT);
  const throwLine = `You hit ${target.name} with a snowball. Back ${spaces(SNOWBALL_HIT)}.`;
  const players = state.players.map((p) => {
    if (p.id === player.id) return remember({ ...p, snowball: false }, "SNOWBALL!", throwLine, now, throwLine);
    if (p.id === target.id) return remember({ ...p, pos: to }, "SNOWBALL!", `${player.name} hit you with a snowball. Back ${spaces(SNOWBALL_HIT)}.`, now, `Got hit by a snowball. Back ${spaces(SNOWBALL_HIT)}.`);
    return p;
  });
  const cards: RevealCard[] = [{ kind: "snowball", title: "SNOWBALL!", line: `${player.name} hit ${target.name} with a snowball. Back ${spaces(SNOWBALL_HIT)}.` }];
  const result = queueCards({ ...state, players }, now, cards, [{ id: target.id, from: target.pos, to, rammed: true }]);
  return bump(state, {
    players,
    result,
    showUntil: now + showMsFor(result),
    notice: { title: "SNOWBALL!", line: cards[0].line, until: now + NOTICE_MS },
    feed: pushFeed(state, [feedItem(player, `${player.name} hit ${target.name} with a snowball. Back ${spaces(SNOWBALL_HIT)}.`, "snowball", now, [target])]),
  });
}

/** One player rolls (or is rolled for). Their sleigh moves at once. */
export function roll(input: BoardState, playerId: string, round: unknown, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const random = options.random ?? Math.random;
  const state = tick(input, now, random);
  if (state.phase !== "roll") throw new BoardError("Hang on, it is not your turn yet.", 409, "round");
  if (round !== undefined && round !== state.round) throw new BoardError("That turn is over. Try again.", 409, "round");
  const player = findPlayer(state, playerId);
  if (player.finishedAt != null) throw new BoardError("You already finished.");
  if (!currentGroup(state).some((p) => p.id === playerId)) throw new BoardError("Not your turn yet.", 409, "round");
  if (state.rolls[playerId] != null) return state;
  return applyRoll(state, playerId, die(random), now, random);
}

function applyRoll(state: BoardState, playerId: string, value: number, now: number, random: () => number = Math.random): BoardState {
  const player = clearOnRoll(findPlayer(state, playerId), now);
  const from = player.pos;
  const rolledTo = Math.min(FINISH, from + value);
  const landed = applyLanding(rolledTo);
  const finished = markFinish({ ...player, lastRoll: value }, landed.pos, now);
  let nextPlayer = finished.player;
  if (landed.skip) nextPlayer = { ...nextPlayer, skip: nextPlayer.skip + 1 };
  if (landed.gift === "snowball") nextPlayer = { ...nextPlayer, snowball: true };
  if (landed.card && !finished.card) nextPlayer = remember(nextPlayer, landed.card.title, landed.card.line, now, storyFor(landed.card));
  if (finished.card) nextPlayer = remember(nextPlayer, finished.card.title, finished.card.line, now, storyFor(finished.card));
  let players = state.players.map((p) => (p.id === playerId ? nextPlayer : p));
  const mid: BoardState = { ...state, players };
  const bumpHit = applyBump(mid, playerId, nextPlayer.pos);
  players = bumpHit.players;
  if (bumpHit.cards[0] && bumpHit.moves[0]) {
    const vid = bumpHit.moves[0].id;
    players = players.map((p) => (p.id === vid ? remember(p, bumpHit.cards[0].title, bumpHit.cards[0].line, now, storyFor(bumpHit.cards[0])) : p));
  }
  const cards = [landed.card, finished.card, ...bumpHit.cards].filter((c): c is RevealCard => !!c);
  const moves: RoundResult["moves"] = [
    { id: playerId, from, to: nextPlayer.pos, boosted: landed.card?.kind === "present" || landed.card?.kind === "shortcut" || undefined },
    ...bumpHit.moves,
  ];
  const items: FeedItem[] = [];
  if (landed.card) items.push(feedItem(nextPlayer, landingFeed(nextPlayer.name, landed.card), landed.card.kind, now));
  if (finished.card) items.push(feedItem(nextPlayer, poleLine(nextPlayer.name), "win", now));
  if (bumpHit.cards[0] && bumpHit.moves[0]) {
    const victim = players.find((p) => p.id === bumpHit.moves[0].id);
    if (victim) items.push(feedItem(victim, `${victim.name} got bumped. Back ${spaces(BUMP_BACK)}.`, "ram", now));
  }
  const rolls = { ...state.rolls, [playerId]: value };
  const result = queueCards({ ...state, players }, now, cards, moves);
  const showUntil = now + (cards.length ? Math.min(showMsFor(result), MOVE_MS + REVEAL_MS) : MOVE_MS);
  const next = bump(state, { players, rolls, result, showUntil, autoRollAt: state.autoRollAt, feed: pushFeed(state, items) });
  if (someoneFinished(next)) return finishRace(next, now, "pole");
  if (groupDone(next, now)) return advanceAfterGroup(next, now, random);
  return next;
}

export type ActBody = Record<string, unknown>;

export function applyPlayerMove(current: BoardState, playerId: string, body: ActBody, options: ActOptions = {}): BoardState {
  if (body.throw === true || body.choice === "throw") return throwSnowball(current, playerId, options);
  if (body.roll === true || body.roll === 1 || body.choice === "roll") return roll(current, playerId, body.round, options);
  throw new BoardError("Click Roll when it's your turn.");
}

export function needsTick(state: BoardState, now: number): boolean {
  if (state.phase !== "roll") return false;
  if (clockExpired(state, now)) return true;
  const people = currentGroup(state);
  const pending = people.filter((p) => state.rolls[p.id] == null);
  if (pending.length && state.autoRollAt != null && now >= state.autoRollAt) return true;
  if (people.length && people.every((p) => state.rolls[p.id] != null) && state.showUntil != null && now >= state.showUntil) return true;
  if (!people.length) return true;
  return false;
}

export function tick(state: BoardState, now: number, random: () => number = Math.random): BoardState {
  let current = state;
  for (let guard = 0; guard < 12 && needsTick(current, now); guard += 1) {
    if (current.phase !== "roll") break;
    if (clockExpired(current, now)) {
      current = finishRace(current, now, someoneFinished(current) ? "pole" : "time");
      break;
    }
    const pending = currentGroup(current).filter((p) => current.rolls[p.id] == null);
    if (pending.length && current.autoRollAt != null && now >= current.autoRollAt) {
      for (const p of pending) {
        if (current.phase !== "roll") break;
        if (current.rolls[p.id] != null) continue;
        current = applyRoll(current, p.id, die(random), now, random);
      }
      continue;
    }
    if (groupDone(current, now)) current = advanceAfterGroup(current, now, random);
  }
  return current;
}

export function setClock(state: BoardState, minutes: unknown): BoardState {
  if (state.phase !== "lobby") throw new BoardError("Set the clock before the race starts.", 409);
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) throw new BoardError("Pick how many minutes.");
  const clamped = Math.round(Math.max(MIN_CLOCK_MINUTES, Math.min(MAX_CLOCK_MINUTES, minutes)));
  return bump(state, { clockMinutes: clamped });
}

export function removePlayer(state: BoardState, playerId: string, now = Date.now()): BoardState {
  if (!state.players.some((p) => p.id === playerId)) return state;
  const rolls = { ...state.rolls };
  delete rolls[playerId];
  const groups = state.groups.map((g) => g.filter((id) => id !== playerId)).filter((g) => g.length > 0);
  let next = bump(state, {
    players: state.players.filter((p) => p.id !== playerId),
    rolls,
    groups,
    groupIndex: Math.min(state.groupIndex, Math.max(0, groups.length - 1)),
  });
  if (next.phase === "roll") {
    if (!currentGroup(next).length) next = tick({ ...next, revision: next.revision - 1 }, now);
    else if (groupDone(next, now)) next = advanceAfterGroup(next, now);
  }
  return next;
}

export function restart(state: BoardState): BoardState {
  const fresh = freshBoard();
  return {
    ...fresh,
    revision: state.revision + 1,
    clockMinutes: state.clockMinutes,
    epoch: state.epoch,
    players: state.players.map((p, i) => ({
      ...p,
      pos: 0,
      lane: ([1, 0, 2] as const)[i % LANE_COUNT],
      skip: 0,
      finishedAt: null,
      lastRoll: null,
      snowball: false,
      story: [],
      personal: null,
    })),
  };
}

/** Reset room: nobody left, cards gone, a new room number so old screens don't rejoin on their own. */
export function clearBoard(state: BoardState, now = Date.now()): BoardState {
  return {
    ...freshBoard(),
    revision: state.revision + 1,
    epoch: Math.max(now, (state.epoch ?? 0) + 1),
    result: null,
    notice: null,
    showUntil: null,
  };
}

export type HostAction =
  | { action: "start" }
  | { action: "go" }
  | { action: "remove"; playerId: string }
  | { action: "clock"; minutes: number }
  | { action: "restart" }
  | { action: "clear" };

export function parseHostAction(body: Record<string, unknown>): HostAction {
  switch (body.action) {
    case "start":
    case "go":
    case "restart":
    case "clear":
      return { action: body.action };
    case "remove":
      if (typeof body.playerId !== "string") throw new BoardError("Pick a player to remove.");
      return { action: "remove", playerId: body.playerId };
    case "clock":
      if (typeof body.minutes !== "number") throw new BoardError("Pick how many minutes.");
      return { action: "clock", minutes: body.minutes };
    default:
      throw new BoardError("Unknown host action.");
  }
}

export function applyHost(state: BoardState, action: HostAction, options: ActOptions = {}): BoardState {
  const now = options.now ?? Date.now();
  const random = options.random ?? Math.random;
  switch (action.action) {
    case "start":
      return startRace(state, now, random);
    case "go":
      // Host can hurry the auto-roll: leftover rollers in this group are rolled now.
      if (state.phase !== "roll") throw new BoardError("There is no group to roll right now.", 409);
      return tick(bump(state, { autoRollAt: now }), now, random);
    case "remove":
      return removePlayer(state, action.playerId, now);
    case "clock":
      return setClock(state, action.minutes);
    case "restart":
      return restart(state);
    case "clear":
      return clearBoard(state, now);
  }
}

export type TestWhat = "present" | "hazard" | "shortcut" | "bump" | "finish" | "snowball" | "trap" | "elf" | "joke" | "throw";
export const TEST_WHATS: readonly TestWhat[] = ["present", "hazard", "shortcut", "bump", "finish", "snowball", "trap", "elf", "joke", "throw"];

export function applyTest(state: BoardState, what: unknown, options: ActOptions & { allowed: boolean; targetId?: unknown }): BoardState {
  if (!options.allowed) throw new BoardError("Test mode is off on the live site.", 403);
  const now = options.now ?? Date.now();
  if (state.phase === "lobby" || state.phase === "won") throw new BoardError("Start a race first.", 409);
  const id = typeof options.targetId === "string" && options.targetId ? options.targetId : currentGroup(state)[0]?.id ?? state.players.find((p) => p.finishedAt == null)?.id;
  if (!id) throw new BoardError("Nobody is racing.");
  const player = findPlayer(state, id);
  const force = (pos: number, extra?: Partial<BoardPlayer>, cards: RevealCard[] = [], moves: RoundResult["moves"] = []): BoardState => {
    const card = cards[0];
    const nextP = card ? remember({ ...player, pos, ...extra }, card.title, card.line, now, storyFor(card)) : { ...player, pos, ...extra };
    const players = state.players.map((p) => (p.id === id ? nextP : p));
    const result = queueCards({ ...state, players }, now, cards, [{ id, from: player.pos, to: pos }, ...moves]);
    const items = card ? [feedItem(nextP, landingFeed(player.name, card), card.kind, now)] : [];
    return bump(state, { players, result, showUntil: now + showMsFor(result), notice: { title: card?.title ?? "TEST", line: card?.line ?? "", until: now + NOTICE_MS }, feed: pushFeed(state, items) });
  };
  switch (what) {
    case "present": {
      const at = PRESENTS[0]?.at ?? 5;
      const to = Math.min(FINISH, at + PRESENT_BONUS);
      return force(to, {}, [{ kind: "present", title: "PRESENT!", line: `Opened a present. Ahead ${spaces(PRESENT_BONUS)}.` }]);
    }
    case "snowball": {
      const other = state.players.find((p) => p.id !== id && p.finishedAt == null);
      const cards: RevealCard[] = [{ kind: "snowball", title: "SNOWBALL!", line: "Click Throw snowball to hit the sleigh ahead." }];
      let players = state.players.map((p) => (p.id === id ? remember({ ...p, snowball: true }, cards[0].title, cards[0].line, now, storyFor(cards[0])) : p));
      if (other && other.pos <= player.pos) {
        const ahead = Math.min(FINISH - 1, player.pos + 4);
        players = players.map((p) => (p.id === other.id ? { ...p, pos: ahead } : p));
      }
      const result = queueCards({ ...state, players }, now, cards, []);
      return bump(state, {
        players,
        result,
        showUntil: now + showMsFor(result),
        notice: { title: cards[0].title, line: cards[0].line, until: now + NOTICE_MS },
        feed: pushFeed(state, [feedItem(player, `${player.name} picked up a snowball.`, "snowball", now)]),
      });
    }
    case "trap": {
      const to = Math.max(0, player.pos - TRAP_BACK);
      return force(to, {}, [{ kind: "trap", title: "TRAP!", line: `Hit a trap. Back ${spaces(TRAP_BACK)}.` }]);
    }
    case "elf":
      return applyElf(state, now, options.random ?? Math.random);
    case "joke": {
      const drawn = drawJoke(state.jokeDeck ?? [], options.random ?? Math.random);
      const line = `${drawn.joke.q} ${drawn.joke.a}`;
      return bump(state, {
        jokeDeck: drawn.deck,
        joke: drawn.joke,
        notice: { title: "DAD JOKE", line, until: now + NOTICE_MS },
      });
    }
    case "throw": {
      const armed = bump(state, { players: state.players.map((p) => (p.id === id ? { ...p, snowball: true } : p)) });
      const other = armed.players.find((p) => p.id !== id && p.finishedAt == null);
      const staged = other && other.pos <= player.pos
        ? bump(armed, { players: armed.players.map((p) => (p.id === other.id ? { ...p, pos: Math.min(FINISH - 1, player.pos + 4) } : p)) })
        : armed;
      return throwSnowball(staged, id, options);
    }
    case "hazard": {
      const ice = HAZARDS.find((h) => h.kind === "ice")?.at ?? 8;
      const to = Math.max(0, ice - ICE_BACK);
      return force(to, {}, [{ kind: "ice", title: "ICE!", line: `You slide back ${spaces(ICE_BACK)}.` }]);
    }
    case "shortcut": {
      const at = SHORTCUTS[0]?.at ?? 11;
      const to = Math.min(FINISH, at + SHORTCUT_BONUS);
      return force(to, {}, [{ kind: "shortcut", title: "SHORTCUT!", line: `Took a shortcut. Ahead ${spaces(SHORTCUT_BONUS)}.` }]);
    }
    case "bump": {
      const other = state.players.find((p) => p.id !== id && p.finishedAt == null);
      if (!other) throw new BoardError("Need two racers to bump.");
      const at = Math.max(other.pos, 1);
      const otherTo = Math.max(0, at - BUMP_BACK);
      const cards: RevealCard[] = [{ kind: "ram", title: "BUMP!", line: `${other.name} got bumped. Back ${spaces(BUMP_BACK)}.` }];
      const players = state.players.map((p) => {
        if (p.id === id) return { ...p, pos: at };
        if (p.id === other.id) return remember({ ...p, pos: otherTo }, cards[0].title, cards[0].line, now, storyFor(cards[0]));
        return p;
      });
      const result = queueCards({ ...state, players }, now, cards, [
        { id, from: player.pos, to: at },
        { id: other.id, from: other.pos, to: otherTo, rammed: true },
      ]);
      const bumped = players.find((p) => p.id === other.id) ?? other;
      return bump(state, { players, result, showUntil: now + showMsFor(result), notice: { title: "BUMP!", line: cards[0].line, until: now + NOTICE_MS }, feed: pushFeed(state, [feedItem(bumped, `${other.name} got bumped. Back ${spaces(BUMP_BACK)}.`, "ram", now)]) });
    }
    case "finish": {
      const next = force(FINISH, { finishedAt: now, pos: FINISH }, [{ kind: "win", title: "FINISHED!", line: poleLine(player.name) }]);
      return finishRace(next, now, "pole");
    }
    default:
      throw new BoardError("Unknown test.");
  }
}

export function isBoardState(value: unknown): value is BoardState {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BoardState>;
  return (
    r.v === 5 &&
    typeof r.revision === "number" &&
    typeof r.phase === "string" &&
    Array.isArray(r.players) &&
    Array.isArray(r.groups) &&
    typeof r.round === "number" &&
    !!r.rolls &&
    typeof r.rolls === "object" &&
    typeof r.clockMinutes === "number"
  );
}

const unsaved = new WeakSet<object>();
export const isUnsaved = (state: BoardState): boolean => unsaved.has(state);

/** Anything that isn't a Sleigh Kart state (an empty key, or an older board) starts fresh. */
export function loadBoard(raw: unknown, now = Date.now()): BoardState {
  const value = typeof raw === "string" ? safeParse(raw) : raw;
  if (isBoardState(value)) return { ...freshBoard(), ...value, v: 5 };
  const old = value && typeof value === "object" ? (value as { revision?: unknown; epoch?: unknown }) : {};
  const after = Math.max(now, typeof old.revision === "number" ? old.revision + 1 : 0);
  const fresh: BoardState = { ...freshBoard(), revision: after, epoch: Math.max(now, typeof old.epoch === "number" ? old.epoch + 1 : 0) };
  unsaved.add(fresh);
  return fresh;
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export type PlayerView = PieceRef & { pos: number; lane: Lane; rolled: boolean; picked: boolean; roll: number | null; finished: boolean; snowball?: boolean };
export type Throw = { id: number; at: number; until: number; from: PieceRef; to: PieceRef; ducked: boolean; settled: boolean; shielded?: boolean };
export type ElfStrike = { id: number; at: number; voteEndsAt: number; endsAt: number; votes: Record<string, string>; eligible: string[]; target: PieceRef | null; from: number; to: number; delta: number; text: string };
export const LATE_VOTE_MS = 0;
export const THROW_HOLD_MS = 1500;
export function lossLine(names: string[], amount: number, everyone = false): string {
  return names.length ? `${names.join(" and ")} ${everyone ? "all " : ""}lose ${amount} speed.` : "";
}
export const isYeti = (t: Pick<Throw, "from">) => t.from.id === "yeti";
export type EventKind = "blizzard" | "stampede" | "candy" | "krampus" | "yeti";
export type RoundEvent = { kind: EventKind; round: number; at: number; lane: Lane | null; presents: Present[] };
export const EVENT_TITLE: Record<EventKind, string> = { blizzard: "BLIZZARD!", stampede: "REINDEER STAMPEDE!", candy: "CANDY RUSH!", krampus: "KRAMPUS CHASE!", yeti: "YETI CROSSING!" };
export const EVENT_CARD_MS = 2_000;
export function eventLine(event: Pick<RoundEvent, "kind" | "lane">): string {
  return event.kind;
}

export type BoardView = {
  revision: number;
  epoch: number;
  now: number;
  phase: BoardState["phase"];
  round: number;
  roundEndsAt: number | null;
  showUntil: number | null;
  players: PlayerView[];
  coal: { at: number; lane: Lane }[];
  throws: Throw[];
  result: RoundResult | null;
  finalLap: boolean;
  winnerId: string | null;
  endReason: BoardState["endReason"];
  clockMinutes: number;
  clockEndsAt: number | null;
  elf: ElfStrike | null;
  takenTrees: string[];
  you: {
    id: string;
    rank: number;
    roll: number | null;
    canRoll: boolean;
    finished: boolean;
    placeLine: string;
    waitLine: string | null;
    snowball: boolean;
    canThrow: boolean;
    personal: PersonalResult | null;
    story: string[];
    spacesLine: string;
  } | null;
  feed: FeedItem[];
  joke: Joke | null;
  podium: PlayerView[];
  rolling: PlayerView[];
  upNext: PlayerView[];
  racingGroupCount: number;
  track: { length: number; laps: number; finish: number; hazards: typeof HAZARDS; presents: typeof PRESENTS; forks: typeof SHORTCUTS; coal: typeof COALS };
  event: RoundEvent | null;
  notice: { title: string; line: string; until: number } | null;
};

function toView(state: BoardState, p: BoardPlayer): PlayerView {
  return {
    id: p.id,
    name: p.name,
    tree: p.tree,
    pos: p.pos,
    lane: p.lane,
    rolled: state.rolls[p.id] != null,
    picked: state.rolls[p.id] != null,
    roll: state.rolls[p.id] ?? p.lastRoll,
    finished: p.finishedAt != null,
    snowball: p.snowball,
  };
}

export function boardView(state: BoardState, youId: string | null, now = Date.now()): BoardView {
  const order = standings(state.players);
  const me = youId ? state.players.find((p) => p.id === youId) ?? null : null;
  const rolling = currentGroup(state).map((p) => toView(state, p));
  const upcoming = nextGroup(state).map((p) => toView(state, p));
  const rank = me ? order.findIndex((p) => p.id === me.id) + 1 : 0;
  const canRoll = !!me && state.phase === "roll" && me.finishedAt == null && currentGroup(state).some((p) => p.id === me.id) && state.rolls[me.id] == null;
  let waitLine: string | null = null;
  if (me && state.phase === "roll" && !canRoll && me.finishedAt == null) {
    if (currentGroup(state).some((p) => p.id === me.id) && state.rolls[me.id] != null) {
      waitLine = state.rolls[me.id] ? `You rolled a ${state.rolls[me.id]}. Waiting for the rest of your group.` : "You sit this one out.";
    } else {
      const before = groupBefore(state, me.id);
      waitLine = before.length
        ? `Not your turn yet. You're up after ${nameList(before.map((p) => p.name))}.`
        : "Not your turn yet.";
    }
  } else if (me && state.phase === "won") {
    waitLine = state.winnerId === me.id ? "You win! Merry Christmas!" : `${order[0]?.name ?? "Someone"} wins! You came ${ordinal(rank)}. Merry Christmas!`;
  } else if (me && me.finishedAt != null) {
    waitLine = "You finished. You're waiting at the Pole.";
  }
  const lobbyResult = state.phase === "lobby" ? null : state.result;
  return {
    revision: state.revision,
    epoch: state.epoch ?? 0,
    now,
    phase: state.phase,
    round: state.round,
    roundEndsAt: state.autoRollAt,
    showUntil: state.showUntil,
    players: state.players.map((p) => toView(state, p)),
    coal: COALS.map((c) => ({ at: c.at, lane: c.lane })),
    throws: [],
    result: lobbyResult,
    finalLap: me ? me.pos >= TRACK_LENGTH * Math.max(0, LAPS - 1) && me.finishedAt == null : state.players.some((p) => p.pos >= TRACK_LENGTH * Math.max(0, LAPS - 1) && p.finishedAt == null),
    winnerId: state.winnerId,
    endReason: state.endReason,
    clockMinutes: state.clockMinutes,
    clockEndsAt: clockEndsAt(state),
    elf: null,
    takenTrees: state.players.map((p) => p.tree),
    you: me
      ? {
          id: me.id,
          rank,
          roll: state.rolls[me.id] ?? me.lastRoll,
          canRoll,
          finished: me.finishedAt != null,
          placeLine: `You're in ${ordinal(rank)}.`,
          waitLine,
          snowball: !!me.snowball,
          canThrow: state.phase === "roll" && me.finishedAt == null && !!me.snowball && state.rolls[me.id] == null && currentGroup(state).some((p) => p.id === me.id) && !!racerAhead(state, me.pos, me.id),
          personal: visiblePersonal(me, now),
          story: pastStory(me, now),
          spacesLine: me.finishedAt != null ? "You finished." : `${spaces(Math.max(0, FINISH - me.pos))} to the finish`,
        }
      : null,
    feed: me
      ? (state.feed ?? []).filter((item) => !isFeedAbout(item, me.id))
      : (state.feed ?? []),
    joke: state.joke,
    podium: order.slice(0, 3).map((p) => toView(state, p)),
    rolling,
    upNext: upcoming,
    racingGroupCount: racingGroupCount(state),
    track: { length: TRACK_LENGTH, laps: LAPS, finish: FINISH, hazards: HAZARDS, presents: PRESENTS, forks: SHORTCUTS, coal: COALS },
    event: null,
    notice: state.notice && now < state.notice.until ? state.notice : null,
  };
}

// Re-export the on-screen rules so older imports keep working.
export { RULE_LINE, FINISH, LAPS, TRACK_LENGTH, displaySquare };
