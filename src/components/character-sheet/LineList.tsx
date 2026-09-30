"use client";

import { makeId, type TextLine } from "./types";
import { IconButton } from "./fields";

/** Free-text add/remove line list -- used for class abilities, race traits, and spells. */
export function LineList({
  lines,
  onChange,
  placeholder,
  addLabel,
}: {
  lines: TextLine[];
  onChange: (updater: (prev: TextLine[]) => TextLine[]) => void;
  placeholder: string;
  addLabel: string;
}) {
  function updateLine(id: string, text: string) {
    onChange((prev) => prev.map((l) => (l.id === id ? { ...l, text } : l)));
  }

  function removeLine(id: string) {
    onChange((prev) => prev.filter((l) => l.id !== id));
  }

  function addLine() {
    onChange((prev) => [...prev, { id: makeId(), text: "" }]);
  }

  return (
    <div className="space-y-2 print:space-y-1">
      {lines.map((line) => (
        <div key={line.id} className="flex items-center gap-2">
          <input
            type="text"
            value={line.text}
            placeholder={placeholder}
            onChange={(e) => updateLine(line.id, e.target.value)}
            className="w-full rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-panel)] px-2.5 py-1.5 text-sm text-[var(--cs-ink)] outline-none focus:border-[var(--cs-accent)] focus:ring-2 focus:ring-[var(--cs-accent)]/25 print:px-1.5 print:py-0.5 print:text-xs"
          />
          <IconButton label="Remove" variant="danger" onClick={() => removeLine(line.id)} />
        </div>
      ))}
      {lines.length === 0 && (
        <p className="text-sm text-[var(--cs-muted)] italic print:hidden">Nothing added yet.</p>
      )}
      <IconButton label={addLabel} variant="ghost" onClick={addLine} />
    </div>
  );
}
