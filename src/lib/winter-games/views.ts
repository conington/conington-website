import { CONTENT, type Clue } from "./content";
import { PLAYER_COLORS, type PlayerId } from "./constants";
import {
  activePlayers,
  clueLooksRight,
  jeopardyRemaining,
  own,
  playerName,
  raceCard,
  snowmanPoints,
  surveyGroups,
  topSlots,
  turnOrder,
  type GameState,
  type Player,
  type Screen,
} from "./logic";

export type PublicPlayer = {
  id: PlayerId;
  nickname: string;
  color: string;
  ink: string;
};

function playerLook(index: number) {
  return PLAYER_COLORS[index % PLAYER_COLORS.length] ?? PLAYER_COLORS[0];
}

function playersOf(state: GameState): PublicPlayer[] {
  return activePlayers(state).map((player, index) => {
    const look = playerLook(index);
    return {
      id: player.id,
      nickname: player.nickname,
      color: look.color,
      ink: look.ink,
    };
  });
}

function winners(state: GameState, scores: Record<PlayerId, number>, players: readonly PlayerId[]): string[] {
  if (players.length === 0) return [];
  const best = Math.max(...players.map((playerId) => own(scores, playerId) ?? 0));
  if (best <= 0) return [];
  return players.filter((playerId) => (own(scores, playerId) ?? 0) === best).map((playerId) => playerName(state, playerId));
}

function jeopardyBlock(state: GameState, now: number, player: Player | null, host: boolean) {
  const game = state.jeopardy;
  const remainingMs = jeopardyRemaining(game, now);
  const judging = game.status === "open" && remainingMs === 0;
  const clue = game.clueId ? CONTENT.jeopardy.clues.find((item) => item.id === game.clueId) ?? null : null;
  const yourAnswer = player && clue ? own(own(game.answers, clue.id), player.id) ?? null : null;
  return {
    status: game.status,
    judging,
    turn: game.turn,
    turnName: playerName(state, game.turn),
    order: turnOrder(state),
    used: game.used,
    categories: CONTENT.jeopardy.categories,
    clues: CONTENT.jeopardy.clues.map((item) => ({
      id: item.id,
      category: item.category,
      value: item.value,
      used: game.used.includes(item.id),
    })),
    clue: clue
      ? {
          id: clue.id,
          category: clue.category,
          value: clue.value,
          clue: clue.clue,
          answer: host && judging ? clue.answer : null,
        }
      : null,
    remainingMs,
    paused: game.paused,
    scores: game.scores,
    yourAnswer: yourAnswer?.text ?? null,
    locked: Boolean(yourAnswer),
    answers: host && judging && clue ? playerAnswers(state, game.answers[clue.id], clue) : null,
    marks: host && clue ? game.marks[clue.id] ?? {} : {},
  };
}

function playerAnswers(
  state: GameState,
  bag: Partial<Record<PlayerId, { text: string; playerId: string }>> | undefined,
  clue: Clue,
) {
  return activePlayers(state).map((item) => {
    const answer = own(bag, item.id);
    return {
      playerId: item.id,
      name: item.nickname,
      text: answer?.text ?? "",
      looksRight: answer ? clueLooksRight(clue, answer.text) : false,
    };
  });
}

function surveyBlock(state: GameState, now: number, player: Player | null, host: boolean) {
  const survey = state.survey;
  const finished = Object.values(survey.answers).filter((item) => item != null).length;
  const slots = topSlots(survey, survey.prompt);
  const shown = survey.flipped[survey.prompt] ?? 0;
  const key = String(survey.prompt);
  const guesses = player ? own(own(survey.guesses, key), player.id) ?? [] : [];
  return {
    phase: survey.phase,
    prompts: CONTENT.survey.prompts,
    prompt: survey.prompt,
    finished,
    total: activePlayers(state).length,
    yours: player ? survey.answers[player.id] ?? null : null,
    remainingMs: survey.phase === "round" && survey.endsAt ? Math.max(0, survey.endsAt - now) : null,
    guesses,
    groups: host && survey.phase === "review"
      ? CONTENT.survey.prompts.map((prompt, index) => ({
          prompt,
          index,
          answers: surveyGroups(survey, index).map((group) => ({ label: group.label, count: group.count })),
        }))
      : [],
    slots: slots.map((slot, index) => {
      const hidden = survey.phase === "round" && index < slots.length - shown;
      return {
        index,
        rank: index + 1,
        hidden,
        text: hidden ? "" : slot.label,
        count: hidden ? null : slot.count,
      };
    }),
    allGuesses:
      host && survey.phase === "round" && (survey.endsAt == null || survey.endsAt <= now)
        ? activePlayers(state).map((item) => ({ playerId: item.id, name: item.nickname, guesses: own(own(survey.guesses, key), item.id) ?? [] }))
        : [],
    confirmed: survey.confirmed[key] ?? {},
    scores: survey.scores,
  };
}

function snowmanBlock(state: GameState, now: number, player: Player | null) {
  const snow = state.snowman;
  const key = String(snow.round);
  const order = snow.order[key] ?? Object.keys(snow.drawings[key] ?? {});
  const reveal = snow.phase === "reveal" || snow.phase === "done";
  const names = new Map(state.players.map((item) => [item.id, item.nickname]));
  const points = snowmanPoints(snow);
  const visible = snow.phase === "gallery" || snow.phase === "vote" || snow.phase === "reveal" || snow.phase === "done";
  const gallery = visible ? order.map((id, index) => ({
    number: index + 1,
    playerId: id,
    nickname: reveal ? names.get(id) ?? "Player" : null,
    image: snow.drawings[key]?.[id] ?? "",
    votes: reveal ? [...(Object.values(snow.votes[key] ?? {}))].filter((artist) => artist === id).length : null,
  })) : [];
  const voted = player ? snow.votes[key]?.[player.id] ?? null : null;
  const best = Math.max(0, ...[...points.values()]);
  const roundWinners = reveal
    ? [...points.entries()].filter(([, count]) => count === best && best > 0).map(([id]) => id)
    : [];
  return {
    rounds: snow.rounds,
    round: snow.round,
    prompt: snow.prompt,
    prompts: CONTENT.snowman.prompts,
    phase: snow.phase,
    optOut: player ? Boolean(snow.optOut[player.id]) : false,
    remainingMs: snow.endsAt ? Math.max(0, snow.endsAt - now) : null,
    submitted: player ? Boolean(snow.drawings[key]?.[player.id]) : false,
    gallery,
    votedFor: voted,
    voteCount: Object.keys(snow.votes[key] ?? {}).length,
    voters: activePlayers(state).length,
    votingClosed: snow.votingClosed,
    roundWinners,
    points: reveal ? Object.fromEntries(points) : {},
  };
}

function raceBlock(state: GameState, now: number, player: Player | null, host: boolean) {
  const race = state.race;
  const card = race.challenge ? raceCard(race.challenge.card) : null;
  const judging = Boolean(card && race.challenge && race.challenge.endsAt <= now);
  const showAnswer = host && judging;
  return {
    phase: race.phase,
    layout: CONTENT.race.layout,
    positions: race.positions,
    turn: race.turn,
    turnName: playerName(state, race.turn),
    yourTurn: player?.id === race.turn,
    rolled: race.rolled,
    lastRoll: race.lastRoll,
    message: race.message,
    boardError: CONTENT.boardError,
    winner: race.winner,
    winnerName: race.winner ? playerName(state, race.winner) : null,
    tiePlayers: race.tiePlayers,
    tieRolls: race.tieRolls,
    challenge: card
      ? {
          type: card.type,
          prompt: card.text,
          remainingMs: race.challenge ? Math.max(0, race.challenge.endsAt - now) : 0,
          answer: showAnswer && card.type === "trivia" ? card.answer : null,
          examples: showAnswer && card.type === "name3" ? card.examples : [],
          looksRight: showAnswer && card.type === "trivia" && race.challenge?.text
            ? answersMatchSafe(race.challenge.text, card)
            : false,
          response: player?.id === race.turn || (host && judging) ? race.challenge?.text ?? "" : "",
          locked: Boolean(race.challenge?.text),
        }
      : null,
  };
}

function answersMatchSafe(text: string, card: ReturnType<typeof raceCard>): boolean {
  if (card.type !== "trivia") return false;
  return clueLooksRight({ id: "", category: "", value: 0, clue: "", answer: card.answer, alternates: card.alternates }, text);
}

function resultsBlock(state: GameState) {
  const points = snowmanPoints(state.snowman);
  const best = Math.max(0, ...[...points.values()]);
  const names = new Map(state.players.map((player) => [player.id, player.nickname]));
  const artists = [...points.entries()]
    .filter(([, count]) => count === best && best > 0)
    .map(([id, count]) => {
      let image = "";
      for (const round of Object.values(state.snowman.drawings)) {
        if (round[id]) image = round[id] ?? image;
      }
      return { id, nickname: names.get(id) ?? "Player", votes: count, image };
    });
  const people = activePlayers(state).map((player) => player.id);
  return {
    jeopardy: { winners: state.jeopardy.status === "done" || state.jeopardy.used.length > 0 ? winners(state, state.jeopardy.scores, people) : [], scores: state.jeopardy.scores },
    survey: { winners: state.survey.phase === "done" || state.survey.phase === "round" ? winners(state, state.survey.scores, people) : [], scores: state.survey.scores },
    race: { winner: state.race.winner ? playerName(state, state.race.winner) : null, positions: state.race.positions },
    snowman: artists,
  };
}

export type HostView = ReturnType<typeof hostView>;
export type PlayerView = ReturnType<typeof playerView>;

export function hostView(state: GameState, now: number) {
  return {
    role: "host" as const,
    revision: state.revision,
    serverNow: now,
    ended: state.ended,
    live: state.live,
    screen: state.screen as Screen,
    players: playersOf(state),
    startPlayer: state.startPlayer,
    tiePick: state.tiePick,
    jeopardy: jeopardyBlock(state, now, null, true),
    survey: surveyBlock(state, now, null, true),
    snowman: snowmanBlock(state, now, null),
    race: raceBlock(state, now, null, true),
    results: resultsBlock(state),
  };
}

export function playerView(state: GameState, now: number, playerId: string | null) {
  const player = playerId ? state.players.find((item) => item.id === playerId) ?? null : null;
  const seated = player && !player.removed ? player : null;
  return {
    role: "player" as const,
    revision: state.revision,
    serverNow: now,
    ended: state.ended,
    live: state.live,
    screen: state.screen as Screen,
    removed: Boolean(player?.removed),
    you: seated ? { id: seated.id, nickname: seated.nickname } : null,
    players: playersOf(state),
    jeopardy: jeopardyBlock(state, now, seated, false),
    survey: surveyBlock(state, now, seated, false),
    snowman: snowmanBlock(state, now, seated),
    race: raceBlock(state, now, seated, false),
    results: state.screen === "results" ? resultsBlock(state) : null,
  };
}
