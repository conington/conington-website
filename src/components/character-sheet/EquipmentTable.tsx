"use client";

import { IconButton } from "./fields";
import { makeId, type EquipmentItem } from "./types";

export function EquipmentTable({
  items,
  onChange,
}: {
  items: EquipmentItem[];
  onChange: (updater: (prev: EquipmentItem[]) => EquipmentItem[]) => void;
}) {
  function update<K extends keyof EquipmentItem>(id: string, key: K, value: EquipmentItem[K]) {
    onChange((prev) => prev.map((i) => (i.id === id ? { ...i, [key]: value } : i)));
  }

  function remove(id: string) {
    onChange((prev) => prev.filter((i) => i.id !== id));
  }

  function add() {
    onChange((prev) => [...prev, { id: makeId(), name: "", qty: 1 }]);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-1.5 rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-panel)] p-1.5"
          >
            <input
              type="text"
              value={item.name}
              placeholder="Item"
              onChange={(e) => update(item.id, "name", e.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--cs-ink)] outline-none print:text-xs"
            />
            <input
              type="number"
              value={item.qty}
              min={0}
              onChange={(e) => update(item.id, "qty", Number(e.target.value) || 0)}
              aria-label="Quantity"
              className="w-12 shrink-0 rounded-[3px] border border-[var(--cs-border)] bg-[var(--cs-bg)] px-1 py-0.5 text-center text-sm text-[var(--cs-ink)] outline-none focus:border-[var(--cs-accent)] print:w-9 print:text-xs"
            />
            <IconButton label="Remove" variant="danger" onClick={() => remove(item.id)} />
          </div>
        ))}
      </div>
      {items.length === 0 && <p className="text-sm text-[var(--cs-muted)] italic print:hidden">No items added yet.</p>}
      <IconButton label="+ Add item" variant="ghost" onClick={add} />
    </div>
  );
}
