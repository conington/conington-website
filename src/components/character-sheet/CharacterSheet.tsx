"use client";

import { useMemo, useRef } from "react";
import styles from "./character-sheet.module.css";
import { useSheetState, clearSavedSheet } from "./useSheetState";
import {
  ABILITY_KEYS,
  THEMES,
  defaultSheet,
  encumbranceTier,
  totalAC,
  type AbilityState,
  type ThemeId,
} from "./types";
import { CheckboxField, IconButton, NumberField, Section, TextAreaField, TextField } from "./fields";
import { AbilityCard } from "./AbilityCard";
import { ThemePicker } from "./ThemePicker";
import { DamageBoxGrid } from "./DamageTracker";
import { WeaponsTable } from "./WeaponsTable";
import { EquipmentTable } from "./EquipmentTable";
import { SpellSlotsTable } from "./SpellSlotsTable";
import { LineList } from "./LineList";

const PARTY_PORTRAITS = [
  "/party-stag-lord.png",
  "/party-orc-warrior.png",
  "/party-swordswoman.png",
  "/party-mage.png",
  "/party-viking-swordsman.png",
  "/party-kilted-archer.png",
  "/party-archer-horseback.png",
];

export function CharacterSheet() {
  const [sheet, setSheet] = useSheetState();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const theme = useMemo(() => THEMES.find((t) => t.id === sheet.theme) ?? THEMES[0], [sheet.theme]);
  const cssVars = {
    "--cs-accent": theme.accent,
    "--cs-accent-dark": theme.accentDark,
    "--cs-accent-soft": theme.accentSoft,
    "--cs-bg": "#f6f6f4",
    "--cs-panel": "#ffffff",
    "--cs-border": "#dcdcd6",
    "--cs-ink": "#1f1f1f",
    "--cs-muted": "#6b6b66",
  } as React.CSSProperties;

  const damagedSet = new Set(sheet.combat.damagedBoxes);
  const ac = totalAC(sheet.combat);

  function setTheme(id: ThemeId) {
    setSheet((s) => ({ ...s, theme: id }));
  }

  function setClassAbilitiesEnabled(enabled: boolean) {
    setSheet((s) => ({ ...s, classAbilities: { ...s.classAbilities, enabled } }));
  }

  function setRaceAbilitiesEnabled(enabled: boolean) {
    setSheet((s) => ({ ...s, raceAbilities: { ...s.raceAbilities, enabled } }));
  }

  function setIdentity(patch: Partial<typeof sheet.identity>) {
    setSheet((s) => ({ ...s, identity: { ...s.identity, ...patch } }));
  }

  function setAbility(key: (typeof ABILITY_KEYS)[number], next: AbilityState) {
    setSheet((s) => ({ ...s, abilities: { ...s.abilities, [key]: next } }));
  }

  function setCombat(patch: Partial<typeof sheet.combat>) {
    setSheet((s) => ({ ...s, combat: { ...s.combat, ...patch } }));
  }

  function setMaxHp(maxHp: number) {
    setSheet((s) => {
      const clampedDamaged = s.combat.damagedBoxes.filter((i) => i < maxHp);
      return {
        ...s,
        combat: { ...s.combat, maxHp, damagedBoxes: clampedDamaged, currentHp: maxHp - clampedDamaged.length },
      };
    });
  }

  function setCurrentHp(currentHp: number) {
    setSheet((s) => {
      const damagedCount = Math.max(0, Math.min(s.combat.maxHp, s.combat.maxHp - currentHp));
      return {
        ...s,
        combat: {
          ...s.combat,
          currentHp,
          damagedBoxes: Array.from({ length: damagedCount }, (_, i) => i),
        },
      };
    });
  }

  function toggleDamageBox(index: number) {
    setSheet((s) => {
      const set = new Set(s.combat.damagedBoxes);
      if (set.has(index)) set.delete(index);
      else set.add(index);
      const damagedBoxes = Array.from(set).sort((a, b) => a - b);
      return {
        ...s,
        combat: { ...s.combat, damagedBoxes, currentHp: s.combat.maxHp - damagedBoxes.length },
      };
    });
  }

  function setSpellcasting(patch: Partial<typeof sheet.spellcasting>) {
    setSheet((s) => ({ ...s, spellcasting: { ...s.spellcasting, ...patch } }));
  }

  function setCoins(patch: Partial<typeof sheet.equipment.coins>) {
    setSheet((s) => ({ ...s, equipment: { ...s.equipment, coins: { ...s.equipment.coins, ...patch } } }));
  }

  function handleReset() {
    if (!window.confirm("Clear this character sheet and start over? This can't be undone.")) return;
    clearSavedSheet();
    setSheet(defaultSheet());
  }

  return (
    <div
      ref={wrapperRef}
      style={cssVars}
      className="relative min-h-screen bg-[var(--cs-bg)] pb-24 text-[var(--cs-ink)] print:bg-transparent print:p-[0.5in]"
    >
      {/* Toolbar */}
      <div className="print:hidden sticky top-0 z-20 border-b border-[var(--cs-border)] bg-[var(--cs-panel)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <h1 className={`${styles.display} text-xl text-[var(--cs-accent-dark)] sm:text-2xl`}>
            Castles &amp; Crusades Character Sheet
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <ThemePicker active={sheet.theme} onSelect={setTheme} />
            <IconButton label="Reset sheet" variant="danger" onClick={handleReset} />
            <IconButton label="Print / Save as PDF" variant="solid" onClick={() => window.print()} />
          </div>
        </div>
      </div>

      {/* "Meet the party" banner -- purely decorative, screen only. The old
          1600s map of Galway as a backdrop with the full-color party
          lineup standing on it, like a show poster. Source art is only
          ~220px square per character, so they're sized modestly (h-24/32)
          rather than blown up soft. */}
      <div className="print:hidden relative overflow-hidden border-b border-[var(--cs-border)]">
        <img src="/galway-map.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[var(--cs-bg)]/78" />
        <div className="relative mx-auto max-w-5xl px-4 py-5 sm:px-6">
          <h2 className={`${styles.display} text-center text-2xl text-[var(--cs-accent-dark)] sm:text-3xl`}>
            The Liberators of Galway
          </h2>
          <div className="mt-3 flex flex-wrap items-end justify-center gap-x-1 gap-y-2 sm:gap-x-2">
            {PARTY_PORTRAITS.map((src) => (
              <img key={src} src={src} alt="" aria-hidden="true" className="h-24 w-auto drop-shadow-md sm:h-32" />
            ))}
          </div>
        </div>
      </div>

      <main className="relative mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 print:max-w-none print:space-y-1 print:px-0 print:py-0">
        {/* Identity */}
        <Section title="Identity">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 print:gap-1.5">
            <TextField
              label="Character Name"
              value={sheet.identity.name}
              onChange={(v) => setIdentity({ name: v })}
              className="col-span-2 sm:col-span-2 md:col-span-2"
            />
            <TextField label="Class" value={sheet.identity.className} onChange={(v) => setIdentity({ className: v })} />
            <NumberField label="Level" value={sheet.identity.level} onChange={(v) => setIdentity({ level: v })} min={0} />
            <TextField label="Race" value={sheet.identity.race} onChange={(v) => setIdentity({ race: v })} />
            <TextField label="Alignment" value={sheet.identity.alignment} onChange={(v) => setIdentity({ alignment: v })} />
            <TextField
              label="Background / Origin"
              value={sheet.identity.background}
              onChange={(v) => setIdentity({ background: v })}
              className="col-span-2"
            />
            <TextField label="Deity / Patron" value={sheet.identity.deity} onChange={(v) => setIdentity({ deity: v })} />
            <TextField
              label="Languages"
              value={sheet.identity.languages}
              onChange={(v) => setIdentity({ languages: v })}
              className="col-span-2"
            />
            <TextField label="Movement" value={sheet.identity.movement} onChange={(v) => setIdentity({ movement: v })} />
          </div>
        </Section>

        {/* Ability Scores */}
        <Section title="Ability Scores">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 print:grid-cols-6 print:gap-1.5">
            {ABILITY_KEYS.map((key) => (
              <AbilityCard key={key} abilityKey={key} ability={sheet.abilities[key]} onChange={(next) => setAbility(key, next)} />
            ))}
          </div>
        </Section>

        {/* Combat */}
        <Section title="Combat">
          <div className="grid gap-5 md:grid-cols-2 print:gap-2">
            <div>
              <div className="mb-2 flex items-center justify-between print:mb-1">
                <h3 className="text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:text-[9px]">
                  Armor Class
                </h3>
                <div className="flex items-baseline gap-1.5 rounded-sm border border-[var(--cs-border)] bg-[var(--cs-accent-soft)] px-3 py-0.5 print:px-1.5 print:py-0">
                  <span className="text-[10px] font-semibold tracking-wide text-[var(--cs-accent-dark)] uppercase print:text-[8px]">
                    Total
                  </span>
                  <span className="text-2xl font-bold text-[var(--cs-accent-dark)] print:text-base">{ac}</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 print:gap-1">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-0 print:text-[8px]">
                    Base
                  </label>
                  <input
                    type="number"
                    value={10}
                    disabled
                    className="w-full rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-bg)] px-2.5 py-1.5 text-sm text-[var(--cs-muted)] print:px-1.5 print:py-0.5 print:text-xs"
                  />
                </div>
                <NumberField label="Armor" value={sheet.combat.acArmor} onChange={(v) => setCombat({ acArmor: v })} />
                <NumberField label="Shield" value={sheet.combat.acShield} onChange={(v) => setCombat({ acShield: v })} />
                <NumberField label="Dex Mod" value={sheet.combat.acDexMod} onChange={(v) => setCombat({ acDexMod: v })} />
                <NumberField label="Misc" value={sheet.combat.acMisc} onChange={(v) => setCombat({ acMisc: v })} />
                <NumberField label="Magic" value={sheet.combat.acMagic} onChange={(v) => setCombat({ acMagic: v })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 print:gap-1.5">
              <NumberField label="Max HP" value={sheet.combat.maxHp} onChange={setMaxHp} min={0} />
              <NumberField label="Current HP" value={sheet.combat.currentHp} onChange={setCurrentHp} />
              <NumberField
                label="Initiative Mod"
                value={sheet.combat.initiativeMod}
                onChange={(v) => setCombat({ initiativeMod: v })}
              />
            </div>

            <div className="md:col-span-2">
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-1 print:text-[9px]">
                Damage Tracker
              </h3>
              <DamageBoxGrid maxHp={sheet.combat.maxHp} damaged={damagedSet} onToggle={toggleDamageBox} />
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-1 print:text-[9px]">
                Encumbrance
              </h3>
              <div className="grid grid-cols-2 gap-3 print:gap-1.5">
                <NumberField label="Carried Wt" value={sheet.combat.carriedWt} onChange={(v) => setCombat({ carriedWt: v })} min={0} />
                <NumberField label="Max Load" value={sheet.combat.maxLoad} onChange={(v) => setCombat({ maxLoad: v })} min={0} />
              </div>
              <p className="mt-2 text-sm font-semibold text-[var(--cs-accent-dark)] print:mt-1 print:text-xs">
                Load: {encumbranceTier(sheet.combat.carriedWt, sheet.combat.maxLoad)}
              </p>
            </div>

            <TextAreaField
              label="Saving Throw Note"
              value={sheet.combat.savingThrowNote}
              onChange={(v) => setCombat({ savingThrowNote: v })}
              rows={2}
            />
          </div>
        </Section>

        {/* Weapons & Attacks */}
        <Section title="Weapons &amp; Attacks">
          <WeaponsTable weapons={sheet.weapons} onChange={(updater) => setSheet((s) => ({ ...s, weapons: updater(s.weapons) }))} />
        </Section>

        {/* Class Abilities */}
        <Section
          title="Class Abilities &amp; Features"
          subtitle="Spellcasting, sneak attack, rage, etc."
          className={sheet.classAbilities.enabled ? "" : "print:hidden"}
          right={
            <CheckboxField
              label="This character has class abilities"
              checked={sheet.classAbilities.enabled}
              onChange={setClassAbilitiesEnabled}
            />
          }
        >
          {sheet.classAbilities.enabled ? (
            <LineList
              lines={sheet.classAbilities.lines}
              onChange={(updater) =>
                setSheet((s) => ({ ...s, classAbilities: { ...s.classAbilities, lines: updater(s.classAbilities.lines) } }))
              }
              placeholder="e.g. Sneak Attack +2d6"
              addLabel="+ Add ability"
            />
          ) : (
            <p className="text-sm text-[var(--cs-muted)] italic">
              Check the box above if this character has class abilities to track.
            </p>
          )}
        </Section>

        {/* Race Abilities */}
        <Section
          title="Race Abilities &amp; Traits"
          className={sheet.raceAbilities.enabled ? "" : "print:hidden"}
          right={
            <CheckboxField
              label="This character has race traits"
              checked={sheet.raceAbilities.enabled}
              onChange={setRaceAbilitiesEnabled}
            />
          }
        >
          {sheet.raceAbilities.enabled ? (
            <LineList
              lines={sheet.raceAbilities.lines}
              onChange={(updater) =>
                setSheet((s) => ({ ...s, raceAbilities: { ...s.raceAbilities, lines: updater(s.raceAbilities.lines) } }))
              }
              placeholder="e.g. Darkvision 60ft"
              addLabel="+ Add trait"
            />
          ) : (
            <p className="text-sm text-[var(--cs-muted)] italic">
              Check the box above if this character has race traits to track.
            </p>
          )}
        </Section>

        {/* Spellcasting */}
        <Section
          title="Spellcasting"
          className={sheet.spellcasting.enabled ? "" : "print:hidden"}
          right={
            <CheckboxField
              label="This class casts spells"
              checked={sheet.spellcasting.enabled}
              onChange={(v) => setSpellcasting({ enabled: v })}
            />
          }
        >
          {sheet.spellcasting.enabled ? (
            <div className="space-y-4 print:space-y-2">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:gap-1.5">
                <TextField
                  label="Casting Attribute"
                  value={sheet.spellcasting.castingAttribute}
                  onChange={(v) => setSpellcasting({ castingAttribute: v })}
                />
                <NumberField
                  label="Spell Check Bonus"
                  value={sheet.spellcasting.spellCheckBonus}
                  onChange={(v) => setSpellcasting({ spellCheckBonus: v })}
                />
                <NumberField
                  label="Caster Level"
                  value={sheet.spellcasting.casterLevel}
                  onChange={(v) => setSpellcasting({ casterLevel: v })}
                  min={0}
                />
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-1 print:text-[9px]">
                  Spell Slots
                </h3>
                <SpellSlotsTable
                  slots={sheet.spellcasting.slots}
                  onChange={(updater) =>
                    setSheet((s) => ({ ...s, spellcasting: { ...s.spellcasting, slots: updater(s.spellcasting.slots) } }))
                  }
                />
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-1 print:text-[9px]">
                  Spells Known / Prepared
                </h3>
                <LineList
                  lines={sheet.spellcasting.spells}
                  onChange={(updater) =>
                    setSheet((s) => ({ ...s, spellcasting: { ...s.spellcasting, spells: updater(s.spellcasting.spells) } }))
                  }
                  placeholder="e.g. Magic Missile (1st)"
                  addLabel="+ Add spell"
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--cs-muted)] italic">
              Check &quot;This class casts spells&quot; above to show spellcasting fields.
            </p>
          )}
        </Section>

        {/* Equipment & Treasure */}
        <Section title="Equipment &amp; Treasure">
          <div className="space-y-4 print:space-y-1">
            <EquipmentTable
              items={sheet.equipment.items}
              onChange={(updater) =>
                setSheet((s) => ({ ...s, equipment: { ...s.equipment, items: updater(s.equipment.items) } }))
              }
            />
            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-1 print:text-[9px]">
                Coins
              </h3>
              <div className="grid grid-cols-4 gap-3 print:gap-1.5">
                <NumberField label="PP" value={sheet.equipment.coins.pp} onChange={(v) => setCoins({ pp: v })} min={0} />
                <NumberField label="GP" value={sheet.equipment.coins.gp} onChange={(v) => setCoins({ gp: v })} min={0} />
                <NumberField label="SP" value={sheet.equipment.coins.sp} onChange={(v) => setCoins({ sp: v })} min={0} />
                <NumberField label="CP" value={sheet.equipment.coins.cp} onChange={(v) => setCoins({ cp: v })} min={0} />
              </div>
            </div>
          </div>
        </Section>

        <p className="print:hidden pt-2 text-center text-xs text-[var(--cs-muted)]">
          Autosaves to this browser as you type. Use Print / Save as PDF to export.
        </p>
      </main>

      {/* The print-only decorative page border has been removed entirely --
          see git history / conversation for the print.md-worth of failed
          attempts. Every version tried (position:fixed, background-
          attachment:fixed, JS-injected <img> per page, always-mounted
          <img> per page, and finally even a single always-mounted <img>)
          reliably blanked out the sheet's actual content in real Chrome
          print output, despite each one looking correct in every test
          short of an actual print -- a real, unresolved Chrome bug with
          absolutely-positioned image siblings during print pagination, not
          something fixable from this side. Printing the sheet's actual
          content correctly matters far more than the border, so this is
          disabled until/unless a technique is found that doesn't risk it.
          The original page margins (0.5in) are still print-safe for anyone
          who wants to add a border themselves afterward, e.g. in Canva. */}
    </div>
  );
}
