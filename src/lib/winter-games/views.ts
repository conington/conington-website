import { CONTENT, type Clue } from "./content";
import { MAX_TEAMS, MIN_TEAMS, TEAM_COLORS, TEAM_IDS, type TeamId } from "./constants";
import {
  activePlayers,
  activeTeams,
  clueLooksRight,
  jeopardyRemaining,
  own,
  raceCard,
  snowmanPoints,
  surveyGroups,
  teamName,
  topSlots,
  turnOrder,
  type GameState,
  type Player,
  type Screen,
} from "./logic";

type PublicTeam = {
  id: TeamId;
  name: string;
  icon: string;
  color: string;
  ink: string;
  members: { id: string; nickname: string }[];
};

function teamLook(id: TeamId) {
  const index = Math.max(0, (TEAM_IDS as readonly string[]).indexOf(id));
  return TEAM_COLORS[index % TEAM_COLORS.length] ?? TEAM_COLORS[0];
}

function teamsOf(state: GameState): PublicTeam[] {
  if (!state.teamsMade) return [];
  return state.teams.map((team) => {
    const look = teamLook(team.id);
    return {
      id: team.id,
      name: team.name,
      icon: team.name.replace(/^team\s+/i, "").slice(0, 1).toUpperCase(),
      color: look.color,
      ink: look.ink,
      members: activePlayers(state)
        .filter((player) => player.team === team.id)
        .map((player) => ({ id: player.id, nickname: player.nickname })),
    };
  });
}

function winners(state: GameState, scores: Record<TeamId, number>, teams: readonly TeamId[]): string[] {
  if (teams.length === 0) return [];
  const best = Math.max(...teams.map((team) => own(scores, team) ?? 0));
  if (best <= 0) return [];
  return teams.filter((team) => (own(scores, team) ?? 0) === best).map((team) => teamName(state, team));
}

function jeopardyBlock(state: GameState, now: number, player: Player | null, host: boolean) {
  const game = state.jeopardy;
  const remainingMs = jeopardyRemaining(game, now);
  const judging = game.status === "open" && remainingMs === 0;
  const clue = game.clueId ? CONTENT.jeopardy.clues.find((item) => item.id === game.clueId) ?? null : null;
  const teamAnswer = player?.team && clue ? own(own(game.answers, clue.id), player.team) ?? null : null;
  return {
    status: game.status,
    judging,
    turn: game.turn,
    turnName: teamName(state, game.turn),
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
    yourAnswer: teamAnswer?.text ?? null,
    locked: Boolean(teamAnswer),
    answers: host && judging && clue ? teamAnswers(state, game.answers[clue.id], clue) : null,
    marks: host && clue ? game.marks[clue.id] ?? {} : {},
  };
}

function teamAnswers(
  state: GameState,
  bag: Partial<Record<TeamId, { text: string; playerId: string }>> | undefined,
  clue: Clue,
) {
  return activeTeams(state).map((team) => {
    const answer = own(bag, team);
    return {
      team,
      name: teamName(state, team),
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
  const guesses = player?.team ? own(own(survey.guesses, key), player.team) ?? [] : [];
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
        ? activeTeams(state).map((team) => ({ team, name: teamName(state, team), guesses: own(own(survey.guesses, key), team) ?? [] }))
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
    turnName: teamName(state, race.turn),
    yourTurn: player?.team === race.turn,
    rolled: race.rolled,
    lastRoll: race.lastRoll,
    message: race.message,
    boardError: CONTENT.boardError,
    winner: race.winner,
    winnerName: race.winner ? teamName(state, race.winner) : null,
    tieTeams: race.tieTeams,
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
          response: player?.team === race.turn || (host && judging) ? race.challenge?.text ?? "" : "",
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
  return {
    jeopardy: { winners: state.jeopardy.status === "done" || state.jeopardy.used.length > 0 ? winners(state, state.jeopardy.scores, activeTeams(state)) : [], scores: state.jeopardy.scores },
    survey: { winners: state.survey.phase === "done" || state.survey.phase === "round" ? winners(state, state.survey.scores, activeTeams(state)) : [], scores: state.survey.scores },
    race: { winner: state.race.winner ? teamName(state, state.race.winner) : null, positions: state.race.positions },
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
    players: state.players.filter((player) => !player.removed).map((player) => ({
      id: player.id,
      nickname: player.nickname,
      team: player.team,
    })),
    unteamed: activePlayers(state).filter((player) => !player.team).map((player) => player.id),
    teams: teamsOf(state),
    teamsMade: state.teamsMade,
    teamCount: state.teamCount,
    minTeams: MIN_TEAMS,
    maxTeams: MAX_TEAMS,
    startTeam: state.startTeam,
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
  return {
    role: "player" as const,
    revision: state.revision,
    serverNow: now,
    ended: state.ended,
    live: state.live,
    screen: state.screen as Screen,
    removed: Boolean(player?.removed),
    you: player && !player.removed ? { id: player.id, nickname: player.nickname, team: player.team } : null,
    teams: teamsOf(state),
    teamsMade: state.teamsMade,
    jeopardy: jeopardyBlock(state, now, player && !player.removed ? player : null, false),
    survey: surveyBlock(state, now, player && !player.removed ? player : null, false),
    snowman: snowmanBlock(state, now, player && !player.removed ? player : null),
    race: raceBlock(state, now, player && !player.removed ? player : null, false),
    results: state.screen === "results" ? resultsBlock(state) : null,
  };
}
