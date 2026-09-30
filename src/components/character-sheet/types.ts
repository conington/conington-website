// Data model + defaults for the Castles & Crusades character sheet.
// This is a standalone utility, not part of CONington's site data --
// nothing here is shared with the rest of the app.

export type ThemeId = "maroon" | "navy" | "forest" | "charcoal" | "gold";

export interface Theme {
  id: ThemeId;
  label: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
}

export const THEMES: Theme[] = [
  { id: "maroon", label: "Deep Maroon", accent: "#7a1e2b", accentDark: "#551420", accentSoft: "#f4e6e8" },
  { id: "navy", label: "Navy", accent: "#1c2f4d", accentDark: "#10203a", accentSoft: "#e6ebf4" },
  { id: "forest", label: "Forest Green", accent: "#1f4a30", accentDark: "#12301f", accentSoft: "#e5efe8" },
  { id: "charcoal", label: "Charcoal", accent: "#33383d", accentDark: "#1c2023", accentSoft: "#e9eaec" },
  { id: "gold", label: "Gold", accent: "#7a5a12", accentDark: "#543d0c", accentSoft: "#f3ecdb" },
];

export const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AbilityKey = (typeof ABILITY_KEYS)[number];

export const ABILITY_LABELS: Record<AbilityKey, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export interface AbilityState {
  score: number;
  modifier: number;
  /** true once the player has typed a modifier that doesn't match the auto-calculated value */
  modOverridden: boolean;
  prime: boolean;
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

function defaultAbility(): AbilityState {
  return { score: 10, modifier: 0, modOverridden: false, prime: false };
}

export interface Weapon {
  id: string;
  name: string;
  bth: number;
  mod: number;
  misc: number;
  magic: number;
  damage: string;
  type: string;
}

export interface EquipmentItem {
  id: string;
  name: string;
  qty: number;
}

export interface TextLine {
  id: string;
  text: string;
}

export interface SpellLevelSlots {
  total: number;
  bonus: number;
}

export interface SheetState {
  theme: ThemeId;

  identity: {
    name: string;
    className: string;
    level: number;
    race: string;
    alignment: string;
    background: string;
    deity: string;
    languages: string;
    movement: string;
  };

  abilities: Record<AbilityKey, AbilityState>;

  combat: {
    acArmor: number;
    acShield: number;
    acDexMod: number;
    acMisc: number;
    acMagic: number;
    maxHp: number;
    currentHp: number;
    damagedBoxes: number[];
    initiativeMod: number;
    carriedWt: number;
    maxLoad: number;
    savingThrowNote: string;
  };

  weapons: Weapon[];
  classAbilities: { enabled: boolean; lines: TextLine[] };
  raceAbilities: { enabled: boolean; lines: TextLine[] };

  spellcasting: {
    enabled: boolean;
    castingAttribute: string;
    spellCheckBonus: number;
    casterLevel: number;
    slots: SpellLevelSlots[]; // index 0-9
    spells: TextLine[];
  };

  equipment: {
    items: EquipmentItem[];
    coins: { pp: number; gp: number; sp: number; cp: number };
  };

}

export function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function defaultSheet(): SheetState {
  const abilities = {} as Record<AbilityKey, AbilityState>;
  for (const k of ABILITY_KEYS) abilities[k] = defaultAbility();

  return {
    theme: "maroon",
    identity: {
      name: "",
      className: "",
      level: 1,
      race: "",
      alignment: "",
      background: "",
      deity: "",
      languages: "",
      movement: "",
    },
    abilities,
    combat: {
      acArmor: 0,
      acShield: 0,
      acDexMod: 0,
      acMisc: 0,
      acMagic: 0,
      maxHp: 0,
      currentHp: 0,
      damagedBoxes: [],
      initiativeMod: 0,
      carriedWt: 0,
      maxLoad: 0,
      savingThrowNote: "",
    },
    weapons: [],
    classAbilities: { enabled: true, lines: [] },
    raceAbilities: { enabled: true, lines: [] },
    spellcasting: {
      enabled: false,
      castingAttribute: "",
      spellCheckBonus: 0,
      casterLevel: 1,
      slots: Array.from({ length: 10 }, () => ({ total: 0, bonus: 0 })),
      spells: [],
    },
    equipment: {
      items: [],
      coins: { pp: 0, gp: 0, sp: 0, cp: 0 },
    },
  };
}

export function weaponTotalBtH(w: Weapon): number {
  return (w.bth || 0) + (w.mod || 0) + (w.misc || 0) + (w.magic || 0);
}

export function totalAC(c: SheetState["combat"]): number {
  return 10 + (c.acArmor || 0) + (c.acShield || 0) + (c.acDexMod || 0) + (c.acMisc || 0) + (c.acMagic || 0);
}

export function encumbranceTier(carried: number, maxLoad: number): "Light" | "Medium" | "Heavy" | "Overloaded" | "--" {
  if (!maxLoad || maxLoad <= 0) return "--";
  if (carried <= maxLoad / 3) return "Light";
  if (carried <= (2 * maxLoad) / 3) return "Medium";
  if (carried <= maxLoad) return "Heavy";
  return "Overloaded";
}
