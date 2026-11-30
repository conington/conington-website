import { COALS, displaySquare, FINISH, hazardAt, HAZARDS, isPresent, isShortcut, LANE_COUNT, LAPS, PRESENTS, RULE_LINE, SHORTCUTS, TRACK_LENGTH, type Lane, type Present } from "./board";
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

export type RevealKind = "win" | "present" | "ice" | "drift" | "coal" | "shortcut" | "ram" | "skip" | "time" | "lead" | "final";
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
};

export type BoardState = {
  v: 4;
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
};

export function freshBoard(): BoardState {
  return {
    v: 4,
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
  };
}

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(CONTROL_CHARS, "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
}

function bump(state: BoardState, patch: Partial<BoardState>): BoardState {
  return { ...state, ...patch, v: 4, revision: state.revision + 1 };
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
  const player: BoardPlayer = { id: input.playerId, name, tree, pos: 0, lane, joinedAt: now, skip: 0, finishedAt: null, lastRoll: null };
  return bump(state, { players: [...state.players, player] });
}

export type ActOptions = { random?: () => number; now?: number };

export function startRace(state: BoardState, now: number): BoardState {
  if (state.phase !== "lobby") throw new BoardError("The race already started.", 409);
  if (state.players.length === 0) throw new BoardError("Nobody has joined yet.", 409);
  const groups = splitGroups(state.players.map((p) => p.id));
  return startGroup(
    bump(state, { groups, groupIndex: 0, round: 0, rolls: {}, result: null, notice: null, winnerId: null, endReason: null, clockStart: now }),
    0,
    now,
  );
}

function startGroup(state: BoardState, index: number, now: number): BoardState {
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
    next.v = 4;
    if (groupDone(next, now)) return advanceAfterGroup(next, now);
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

function advanceAfterGroup(state: BoardState, now: number): BoardState {
  if (someoneFinished(state) || clockExpired(state, now)) {
    return finishRace(state, now, someoneFinished(state) ? "pole" : "time");
  }
  return startGroup({ ...state, result: null, showUntil: null, notice: null }, state.groupIndex + 1, now);
}

export function clockEndsAt(state: BoardState): number | null {
  return state.clockStart != null ? state.clockStart + state.clockMinutes * 60_000 : null;
}

function clockExpired(state: BoardState, now: number): boolean {
  const ends = clockEndsAt(state);
  return ends != null && now >= ends;
}

function finishRace(state: BoardState, now: number, reason: "pole" | "time"): BoardState {
  const order = standings(state.players);
  const winner = order[0] ?? null;
  const name = winner?.name ?? "The lead sleigh";
  const line = reason === "time"
    ? `Time's up, and ${name} made it the farthest. Merry Christmas!`
    : "Farthest past the North Pole. Merry Christmas!";
  const result = queueCards(state, now, [{ kind: reason === "time" ? "time" : "win", title: reason === "time" ? "TIME!" : "WINNER!", line }], []);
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

function applyLanding(pos: number): { pos: number; card: RevealCard | null; skip: boolean } {
  const sq = landSquare(pos);
  if (!sq) return { pos, card: null, skip: false };
  if (isPresent(sq)) {
    return { pos: Math.min(FINISH, pos + PRESENT_BONUS), card: { kind: "present", title: "PRESENT!", line: `Open it: ahead ${spaces(PRESENT_BONUS)}.` }, skip: false };
  }
  if (isShortcut(sq)) {
    return { pos: Math.min(FINISH, pos + SHORTCUT_BONUS), card: { kind: "shortcut", title: "SHORTCUT!", line: `A quick cut: ahead ${spaces(SHORTCUT_BONUS)}.` }, skip: false };
  }
  const hazard = hazardAt(sq);
  if (hazard === "ice") {
    return { pos: Math.max(0, pos - ICE_BACK), card: { kind: "ice", title: "ICE!", line: `A slide back ${spaces(ICE_BACK)}.` }, skip: false };
  }
  if (hazard === "drift") {
    return { pos, card: { kind: "drift", title: "SNOWDRIFT!", line: "Stuck. Skip your next roll." }, skip: true };
  }
  if (COALS.some((c) => c.at === sq)) {
    return { pos: Math.max(0, pos - COAL_BACK), card: { kind: "coal", title: "COAL!", line: `Ugh. Back ${spaces(COAL_BACK)}.` }, skip: false };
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
    cards: [{ kind: "ram", title: "BUMP!", line: `${victim.name} gets bumped back ${spaces(BUMP_BACK)}.` }],
    moves: [{ id: victim.id, from: victim.pos, to, rammed: true }],
  };
}

function markFinish(player: BoardPlayer, pos: number, now: number): { player: BoardPlayer; card: RevealCard | null } {
  if (pos < FINISH || player.finishedAt != null) return { player: { ...player, pos }, card: null };
  return {
    player: { ...player, pos: FINISH, finishedAt: now },
    card: { kind: "win", title: "FINISHED!", line: `${player.name} reaches the Pole!` },
  };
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
  return applyRoll(state, playerId, die(random), now);
}

function applyRoll(state: BoardState, playerId: string, value: number, now: number): BoardState {
  const player = findPlayer(state, playerId);
  const from = player.pos;
  const rolledTo = Math.min(FINISH, from + value);
  const landed = applyLanding(rolledTo);
  const finished = markFinish({ ...player, lastRoll: value }, landed.pos, now);
  let nextPlayer = finished.player;
  if (landed.skip) nextPlayer = { ...nextPlayer, skip: nextPlayer.skip + 1 };
  let players = state.players.map((p) => (p.id === playerId ? nextPlayer : p));
  const mid: BoardState = { ...state, players };
  const bumpHit = applyBump(mid, playerId, nextPlayer.pos);
  players = bumpHit.players;
  const cards = [landed.card, finished.card, ...bumpHit.cards].filter((c): c is RevealCard => !!c);
  const moves: RoundResult["moves"] = [
    { id: playerId, from, to: nextPlayer.pos, boosted: landed.card?.kind === "present" || landed.card?.kind === "shortcut" || undefined },
    ...bumpHit.moves,
  ];
  const rolls = { ...state.rolls, [playerId]: value };
  const result = cards.length ? queueCards({ ...state, players }, now, cards, moves) : queueCards({ ...state, players }, now, [], moves);
  const showUntil = now + (cards.length ? showMsFor(result) : MOVE_MS);
  const next = bump(state, { players, rolls, result, showUntil, autoRollAt: state.autoRollAt });
  if (groupDone(next, now)) return advanceAfterGroup(next, now);
  return next;
}

export type ActBody = Record<string, unknown>;

export function applyPlayerMove(current: BoardState, playerId: string, body: ActBody, options: ActOptions = {}): BoardState {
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
    if (clockExpired(current, now) && currentGroup(current).every((p) => current.rolls[p.id] != null)) {
      current = finishRace(current, now, someoneFinished(current) ? "pole" : "time");
      break;
    }
    const pending = currentGroup(current).filter((p) => current.rolls[p.id] == null);
    if (pending.length && current.autoRollAt != null && now >= current.autoRollAt) {
      for (const p of pending) {
        if (current.phase !== "roll") break;
        if (current.rolls[p.id] != null) continue;
        current = applyRoll(current, p.id, die(random), now);
      }
      continue;
    }
    if (groupDone(current, now)) current = advanceAfterGroup(current, now);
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
      return startRace(state, now);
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

export type TestWhat = "present" | "hazard" | "shortcut" | "bump" | "finish" | "snowball";
export const TEST_WHATS: readonly TestWhat[] = ["present", "hazard", "shortcut", "bump", "finish", "snowball"];

export function applyTest(state: BoardState, what: unknown, options: ActOptions & { allowed: boolean; targetId?: unknown }): BoardState {
  if (!options.allowed) throw new BoardError("Test mode is off on the live site.", 403);
  const now = options.now ?? Date.now();
  if (state.phase === "lobby" || state.phase === "won") throw new BoardError("Start a race first.", 409);
  const id = typeof options.targetId === "string" && options.targetId ? options.targetId : currentGroup(state)[0]?.id ?? state.players.find((p) => p.finishedAt == null)?.id;
  if (!id) throw new BoardError("Nobody is racing.");
  const player = findPlayer(state, id);
  const force = (pos: number, extra?: Partial<BoardPlayer>, cards: RevealCard[] = [], moves: RoundResult["moves"] = []): BoardState => {
    const nextP = { ...player, pos, ...extra };
    const players = state.players.map((p) => (p.id === id ? nextP : p));
    const result = queueCards({ ...state, players }, now, cards, [{ id, from: player.pos, to: pos }, ...moves]);
    return bump(state, { players, result, showUntil: now + showMsFor(result), notice: { title: cards[0]?.title ?? "TEST", line: cards[0]?.line ?? "", until: now + NOTICE_MS } });
  };
  switch (what) {
    case "present":
    case "snowball": {
      const at = PRESENTS[0]?.at ?? 5;
      const to = Math.min(FINISH, at + PRESENT_BONUS);
      return force(to, {}, [{ kind: "present", title: "PRESENT!", line: `Open it: ahead ${spaces(PRESENT_BONUS)}.` }]);
    }
    case "hazard": {
      const ice = HAZARDS.find((h) => h.kind === "ice")?.at ?? 8;
      const to = Math.max(0, ice - ICE_BACK);
      return force(to, {}, [{ kind: "ice", title: "ICE!", line: `A slide back ${spaces(ICE_BACK)}.` }]);
    }
    case "shortcut": {
      const at = SHORTCUTS[0]?.at ?? 11;
      const to = Math.min(FINISH, at + SHORTCUT_BONUS);
      return force(to, {}, [{ kind: "shortcut", title: "SHORTCUT!", line: `A quick cut: ahead ${spaces(SHORTCUT_BONUS)}.` }]);
    }
    case "bump": {
      const other = state.players.find((p) => p.id !== id && p.finishedAt == null);
      if (!other) throw new BoardError("Need two racers to bump.");
      const at = Math.max(other.pos, 1);
      const otherTo = Math.max(0, at - BUMP_BACK);
      const players = state.players.map((p) => (p.id === id ? { ...p, pos: at } : p.id === other.id ? { ...p, pos: otherTo } : p));
      const cards: RevealCard[] = [{ kind: "ram", title: "BUMP!", line: `${other.name} gets bumped back ${spaces(BUMP_BACK)}.` }];
      const result = queueCards({ ...state, players }, now, cards, [
        { id, from: player.pos, to: at },
        { id: other.id, from: other.pos, to: otherTo, rammed: true },
      ]);
      return bump(state, { players, result, showUntil: now + showMsFor(result), notice: { title: "BUMP!", line: cards[0].line, until: now + NOTICE_MS } });
    }
    case "finish": {
      return force(FINISH, { finishedAt: now, pos: FINISH }, [{ kind: "win", title: "FINISHED!", line: `${player.name} reaches the Pole!` }]);
    }
    default:
      throw new BoardError("Unknown test.");
  }
}

export function isBoardState(value: unknown): value is BoardState {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<BoardState>;
  return (
    r.v === 4 &&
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
  if (isBoardState(value)) return { ...freshBoard(), ...value, v: 4 };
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

export type PlayerView = PieceRef & { pos: number; lane: Lane; rolled: boolean; picked: boolean; roll: number | null; finished: boolean };
export type Throw = { id: number; at: number; until: number; from: PieceRef; to: PieceRef; ducked: boolean; settled: boolean; shielded?: boolean };
export type ElfStrike = { id: number; at: number; voteEndsAt: number; endsAt: number; votes: Record<string, string>; eligible: string[]; target: PieceRef | null; from: number; to: number; delta: number; text: string };
export const LATE_VOTE_MS = 0;
export const SNOWBALL_HIT = 2;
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
  } | null;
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
        }
      : null,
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
