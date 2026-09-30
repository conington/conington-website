"use client";

import styles from "./character-sheet.module.css";
import type { SpellLevelSlots } from "./types";

/** Levels as columns, Total/Bonus as the two data rows -- matches how paper
 * character sheets lay out spell slots, and is far more compact to print
 * than one row per level. */
export function SpellSlotsTable({
  slots,
  onChange,
}: {
  slots: SpellLevelSlots[];
  onChange: (updater: (prev: SpellLevelSlots[]) => SpellLevelSlots[]) => void;
}) {
  function update(level: number, key: keyof SpellLevelSlots, value: number) {
    onChange((prev) => prev.map((s, i) => (i === level ? { ...s, [key]: value } : s)));
  }

  return (
    <div className="overflow-x-auto">
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Level</th>
            {slots.map((_, level) => (
              <th key={level} className="text-center">
                {level}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="font-semibold whitespace-nowrap text-[var(--cs-accent-dark)]">Total Slots</td>
            {slots.map((s, level) => (
              <td key={level}>
                <input
                  type="number"
                  min={0}
                  value={s.total}
                  onChange={(e) => update(level, "total", Number(e.target.value) || 0)}
                />
              </td>
            ))}
          </tr>
          <tr>
            <td className="font-semibold whitespace-nowrap text-[var(--cs-accent-dark)]">Bonus Slots</td>
            {slots.map((s, level) => (
              <td key={level}>
                <input
                  type="number"
                  min={0}
                  value={s.bonus}
                  onChange={(e) => update(level, "bonus", Number(e.target.value) || 0)}
                />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
