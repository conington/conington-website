"use client";

import styles from "./character-sheet.module.css";

const MAX_BOXES = 300;

/** Clickable HP boxes, kept in sync with currentHp both ways by the parent. */
export function DamageBoxGrid({
  maxHp,
  damaged,
  onToggle,
}: {
  maxHp: number;
  damaged: Set<number>;
  onToggle: (index: number) => void;
}) {
  const count = Math.max(0, Math.min(maxHp, MAX_BOXES));

  if (count === 0) {
    return <p className="text-sm text-[var(--cs-muted)] italic">Set Max HP to show the damage tracker.</p>;
  }

  return (
    <div className={styles.damageGrid}>
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Hit point ${i + 1}${damaged.has(i) ? ", damaged" : ""}`}
          data-damaged={damaged.has(i)}
          className={styles.damageBox}
          onClick={() => onToggle(i)}
        />
      ))}
    </div>
  );
}
