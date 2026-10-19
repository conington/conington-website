export const QUEST_CHARACTERS = [
  { id: "trixy", name: "Trixy", role: "Half-orc Skald/Monk" },
  { id: "ari", name: "Ari", role: "Human Druid" },
  { id: "vilburg", name: "Vilburg", role: "Human Wizard/Burglar" },
  { id: "diarmuid", name: "Diarmuid", role: "Human Bard" },
  { id: "eoin", name: "Eoin", role: "Human Rune Mark" },
  { id: "alexa", name: "Alexa Monger", role: "Human Archer/Thief" },
  { id: "connor", name: "Connor McDougal", role: "Human Warrior Priest" },
] as const;

export type CharacterId = (typeof QUEST_CHARACTERS)[number]["id"];

const IDS = new Set<string>(QUEST_CHARACTERS.map((character) => character.id));

export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === "string" && IDS.has(value);
}

export function characterName(id: CharacterId): string {
  return QUEST_CHARACTERS.find((character) => character.id === id)?.name ?? id;
}

export type VoteCounts = Record<CharacterId, number>;

export function emptyCounts(): VoteCounts {
  return {
    trixy: 0,
    ari: 0,
    vilburg: 0,
    diarmuid: 0,
    eoin: 0,
    alexa: 0,
    connor: 0,
  };
}

export function totalVotes(counts: VoteCounts): number {
  return QUEST_CHARACTERS.reduce((sum, character) => sum + counts[character.id], 0);
}

/** Whole-number share. A real total of 0 is 0%, never a placeholder. */
export function votePercent(count: number, total: number): number {
  if (total <= 0 || count <= 0) return 0;
  return Math.round((count / total) * 100);
}
