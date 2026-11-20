export const BINGO_SYMBOLS = [
  { id: "snowman", label: "SNOWMAN" },
  { id: "mitten", label: "MITTEN" },
  { id: "reindeer", label: "REINDEER" },
  { id: "gingerbread", label: "GINGERBREAD" },
  { id: "candy-cane", label: "CANDY CANE" },
  { id: "snowflake", label: "SNOWFLAKE" },
  { id: "tree", label: "TREE" },
  { id: "wreath", label: "WREATH" },
  { id: "gift", label: "GIFT" },
  { id: "stocking", label: "STOCKING" },
  { id: "bell", label: "BELL" },
  { id: "cocoa", label: "HOT CHOCOLATE" },
  { id: "ornament", label: "ORNAMENT" },
  { id: "scarf", label: "SCARF" },
  { id: "skate", label: "ICE SKATE" },
  { id: "penguin", label: "PENGUIN" },
  { id: "bear", label: "POLAR BEAR" },
  { id: "sled", label: "SLED" },
  { id: "lights", label: "STRING LIGHTS" },
  { id: "holly", label: "HOLLY" },
  { id: "candle", label: "CANDLE" },
  { id: "star", label: "STAR" },
  { id: "globe", label: "SNOW GLOBE" },
  { id: "igloo", label: "IGLOO" },
  { id: "fire", label: "FIREPLACE" },
  { id: "hat", label: "WINTER HAT" },
  { id: "boots", label: "BOOTS" },
  { id: "icicle", label: "ICICLE" },
  { id: "moon", label: "MOON" },
  { id: "owl", label: "OWL" },
  { id: "fox", label: "FOX" },
  { id: "pinecone", label: "PINE CONE" },
  { id: "angel", label: "ANGEL" },
  { id: "drum", label: "DRUM" },
  { id: "ski", label: "SKI" },
  { id: "tea", label: "HOT TEA" },
  { id: "robin", label: "ROBIN" },
  { id: "snowball", label: "SNOWBALL" },
  { id: "lantern", label: "LANTERN" },
  { id: "train", label: "TOY TRAIN" },
  { id: "carrot", label: "CARROT" },
  { id: "shovel", label: "SNOW SHOVEL" },
  { id: "fireworks", label: "FIREWORKS" },
  { id: "earmuffs", label: "EARMUFFS" },
] as const;

export type BingoSymbolId = (typeof BINGO_SYMBOLS)[number]["id"];

export const FREE_ID = "free";

export type BingoCard = {
  cells: string[];
  marks: boolean[];
};

const LINES = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

const IDS = BINGO_SYMBOLS.map((symbol) => symbol.id);

const ID_SET = new Set<string>(IDS);

export function symbolLabel(id: string): string {
  return BINGO_SYMBOLS.find((symbol) => symbol.id === id)?.label ?? "";
}

export function validCard(value: unknown): value is BingoCard {
  if (!value || typeof value !== "object") return false;
  const card = value as BingoCard;
  if (!Array.isArray(card.cells) || card.cells.length !== 25) return false;
  if (!Array.isArray(card.marks) || card.marks.length !== 25) return false;
  if (card.cells[12] !== FREE_ID || card.marks[12] !== true) return false;
  if (card.marks.some((mark) => typeof mark !== "boolean")) return false;
  const picked = card.cells.filter((id) => id !== FREE_ID);
  return picked.length === 24 && new Set(picked).size === 24 && picked.every((id) => ID_SET.has(id));
}

export function validCalled(value: unknown): value is string[] {
  if (!Array.isArray(value)) return false;
  return value.every((id) => typeof id === "string" && ID_SET.has(id)) && new Set(value).size === value.length;
}

export function isBingo(marks: readonly boolean[]): boolean {
  return LINES.some((line) => line.every((index) => marks[index]));
}

export function dealCard(random: () => number = Math.random): BingoCard {
  const pool = [...IDS];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = pool[index] ?? "";
    pool[index] = pool[swap] ?? "";
    pool[swap] = current;
  }
  const cells: string[] = pool.slice(0, 24);
  cells.splice(12, 0, FREE_ID);
  return { cells, marks: cells.map((_, index) => index === 12) };
}

export function drawSymbol(called: readonly string[], random: () => number = Math.random): string | null {
  const left = IDS.filter((id) => !called.includes(id));
  if (left.length === 0) return null;
  return left[Math.floor(random() * left.length)] ?? null;
}
