"use client";

import styles from "./character-sheet.module.css";
import { THEMES, type ThemeId } from "./types";

export function ThemePicker({ active, onSelect }: { active: ThemeId; onSelect: (id: ThemeId) => void }) {
  return (
    <div className="print:hidden flex items-center gap-2">
      <span className="mr-1 text-xs font-semibold tracking-wide text-[var(--cs-muted)] uppercase">Theme</span>
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-label={t.label}
          title={t.label}
          data-active={active === t.id}
          className={styles.themeSwatch}
          style={{ background: t.accent }}
          onClick={() => onSelect(t.id)}
        />
      ))}
    </div>
  );
}
