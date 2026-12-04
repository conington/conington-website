/**
 * Player pieces: chunky sticker Christmas trees. Each pickable tree is a
 * different color with its own topper, and each can be picked once.
 * No yellow or gold anywhere, toppers included.
 */
export type Topper =
  | "star"
  | "bow"
  | "snowflake"
  | "pompom"
  | "moon"
  | "heart"
  | "bell"
  | "ornament"
  | "candycane"
  | "robin";

export type TreeStyle = {
  id: string;
  label: string;
  /** Main color of the tree. */
  body: string;
  /** Darker edge of each layer. */
  shade: string;
  topper: Topper;
  topperColor: string;
  /** Little ornament dots on the tree. */
  baubles: readonly [string, string, string];
  /** A snow cap on each layer. */
  snowy?: boolean;
};

export const TREES: readonly TreeStyle[] = [
  { id: "pine", label: "Pine green", body: "#1f9d55", shade: "#0f6b38", topper: "star", topperColor: "#ffffff", baubles: ["#e1063a", "#5bc8f5", "#ff4fa3"] },
  { id: "cherry", label: "Cherry red", body: "#e1263f", shade: "#9e0f26", topper: "bow", topperColor: "#1f9d55", baubles: ["#ffffff", "#1f9d55", "#5bc8f5"] },
  { id: "snowy", label: "Snowy white", body: "#f4f7fb", shade: "#b9c8db", topper: "snowflake", topperColor: "#3aa6d8", baubles: ["#e1063a", "#1f9d55", "#3aa6d8"], snowy: true },
  { id: "ice", label: "Ice blue", body: "#7fd3f7", shade: "#2f8fc4", topper: "pompom", topperColor: "#ffffff", baubles: ["#ffffff", "#e1063a", "#8a3ffc"] },
  { id: "plum", label: "Plum purple", body: "#8a3ffc", shade: "#5a1fb3", topper: "moon", topperColor: "#dfe5ee", baubles: ["#ff4fa3", "#ffffff", "#5bc8f5"] },
  { id: "pink", label: "Bubblegum pink", body: "#ff6fb5", shade: "#d1307f", topper: "heart", topperColor: "#e1063a", baubles: ["#ffffff", "#8a3ffc", "#5bc8f5"] },
  { id: "teal", label: "Teal", body: "#14b8a6", shade: "#0b7d71", topper: "bell", topperColor: "#dfe5ee", baubles: ["#e1063a", "#ffffff", "#ff4fa3"] },
  { id: "silver", label: "Silver", body: "#c3ccd8", shade: "#7d8a9c", topper: "ornament", topperColor: "#e1063a", baubles: ["#e1063a", "#1f9d55", "#3b82f6"] },
  { id: "midnight", label: "Midnight blue", body: "#2f55d4", shade: "#1a2f8a", topper: "candycane", topperColor: "#e1063a", baubles: ["#ffffff", "#ff4fa3", "#5bc8f5"] },
  { id: "mint", label: "Mint", body: "#7ee0b0", shade: "#2fa874", topper: "robin", topperColor: "#c0392b", baubles: ["#e1063a", "#2f55d4", "#ffffff"] },
];

/** Handed out on their own once every tree above is taken, so joining never stops. */
export const EXTRA_TREES: readonly TreeStyle[] = [
  { id: "coral", label: "Coral", body: "#ff6f61", shade: "#c2402f", topper: "star", topperColor: "#ffffff", baubles: ["#ffffff", "#1f9d55", "#2f55d4"] },
  { id: "lavender", label: "Lavender", body: "#b9a3f5", shade: "#7a5fd1", topper: "snowflake", topperColor: "#ffffff", baubles: ["#e1063a", "#1f9d55", "#ffffff"] },
  { id: "forest", label: "Forest", body: "#0b5d2e", shade: "#063d1e", topper: "bow", topperColor: "#e1063a", baubles: ["#ffffff", "#5bc8f5", "#ff4fa3"] },
  { id: "rose", label: "Rose", body: "#c2185b", shade: "#850e3d", topper: "pompom", topperColor: "#ffffff", baubles: ["#ffffff", "#5bc8f5", "#7ee0b0"] },
  { id: "sky", label: "Sky", body: "#4fa3ff", shade: "#1f6fd1", topper: "heart", topperColor: "#ffffff", baubles: ["#e1063a", "#ffffff", "#1f9d55"] },
  { id: "berry", label: "Berry", body: "#9b1b4d", shade: "#5e0c2c", topper: "bell", topperColor: "#dfe5ee", baubles: ["#ffffff", "#7ee0b0", "#5bc8f5"] },
];

const ALL = [...TREES, ...EXTRA_TREES];

export function treeById(id: string | null | undefined): TreeStyle {
  return ALL.find((tree) => tree.id === id) ?? TREES[0];
}

export function isPickableTree(id: unknown): id is string {
  return typeof id === "string" && TREES.some((tree) => tree.id === id);
}

export function isKnownTree(id: unknown): id is string {
  return typeof id === "string" && ALL.some((tree) => tree.id === id);
}

/** The wanted tree if it is free, else the first free one, else a spare color. */
export function assignTree(wanted: unknown, taken: readonly string[]): string {
  const used = new Set(taken);
  if (isPickableTree(wanted) && !used.has(wanted)) return wanted;
  const free = ALL.find((tree) => !used.has(tree.id));
  if (free) return free.id;
  return ALL[taken.length % ALL.length].id;
}
