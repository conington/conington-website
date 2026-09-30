"use client";

import { abilityModifier, type AbilityKey, type AbilityState, ABILITY_LABELS } from "./types";
import { CheckboxField } from "./fields";
import styles from "./character-sheet.module.css";

export function AbilityCard({
  abilityKey,
  ability,
  onChange,
}: {
  abilityKey: AbilityKey;
  ability: AbilityState;
  onChange: (next: AbilityState) => void;
}) {
  function setScore(score: number) {
    onChange({
      ...ability,
      score,
      // Keep tracking the auto-calculated value unless the player has
      // deliberately typed a different modifier for this ability.
      modifier: ability.modOverridden ? ability.modifier : abilityModifier(score),
    });
  }

  function setModifier(modifier: number) {
    onChange({ ...ability, modifier, modOverridden: modifier !== abilityModifier(ability.score) });
  }

  return (
    <div className="rounded-sm border border-[var(--cs-border)] bg-[var(--cs-bg)] p-3 print:p-1.5">
      <h3
        className={`${styles.display} truncate text-base tracking-wide text-[var(--cs-accent-dark)] uppercase print:text-[11px]`}
      >
        {ABILITY_LABELS[abilityKey]}
      </h3>
      <div className="mt-2 grid grid-cols-2 gap-2 print:mt-0.5 print:gap-1">
        <div>
          <label className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-0 print:text-[8px]">
            Score
          </label>
          <input
            type="number"
            value={ability.score}
            onChange={(e) => setScore(Number(e.target.value) || 0)}
            className="w-full rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-panel)] px-2.5 py-1.5 text-center text-lg font-bold text-[var(--cs-ink)] outline-none focus:border-[var(--cs-accent)] focus:ring-2 focus:ring-[var(--cs-accent)]/25 print:px-1 print:py-0.5 print:text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--cs-muted)] uppercase print:mb-0 print:text-[8px]">
            Modifier
          </label>
          <input
            type="number"
            value={ability.modifier}
            onChange={(e) => setModifier(Number(e.target.value) || 0)}
            className="w-full rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-panel)] px-2.5 py-1.5 text-center text-lg font-bold text-[var(--cs-accent)] outline-none focus:border-[var(--cs-accent)] focus:ring-2 focus:ring-[var(--cs-accent)]/25 print:px-1 print:py-0.5 print:text-sm"
          />
        </div>
      </div>
      <CheckboxField
        label="Prime"
        checked={ability.prime}
        onChange={(v) => onChange({ ...ability, prime: v })}
        className="mt-2 print:mt-1 print:text-[10px]"
      />
    </div>
  );
}
